/* ==========================================================================
   PTW GM SUD — Native Editable OOXML (.docx) Generator
   Produces a true 1-page A4 Microsoft Word document matching the exact
   GM SUD / HSE "PERMIS DE TRAVAIL" layout, 100% client-side & offline.
   Depends on bundled local JSZip (js/vendor/jszip.min.js).
   ========================================================================== */

(function () {
  const PAGE_W = 11906; // A4 width in twips (210mm)
  const PAGE_H = 16838; // A4 height in twips (297mm)
  const MARGIN_LR = 510; // ~9mm
  const MARGIN_TB = 450; // ~8mm
  const CONTENT_W = PAGE_W - MARGIN_LR * 2; // 10886 twips

  // Sidebar width for vertical labels ("Demandeur", "Approbateur", etc.)
  const SIDE_W = 460;
  const BODY_W = CONTENT_W - SIDE_W; // 10426 twips

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function dataUrlToUint8(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i);
    if (!match) return null;
    const ext = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
    const bin = atob(match[2]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return { bytes: arr, ext };
  }

  function runXml(text, opts = {}) {
    const sizeHalf = Math.round((opts.size || 8.5) * 2);
    const font = opts.font || 'Arial';
    const bold = opts.bold ? '<w:b/><w:bCs/>' : '';
    const italic = opts.italic ? '<w:i/>' : '';
    const color = opts.color ? `<w:color w:val="${opts.color}"/>` : '';
    const underline = opts.underline ? '<w:u w:val="single"/>' : '';
    return `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/><w:sz w:val="${sizeHalf}"/><w:szCs w:val="${sizeHalf}"/>${bold}${italic}${underline}${color}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
  }

  function paraXml(children, opts = {}) {
    const jc = opts.align ? `<w:jc w:val="${opts.align}"/>` : '';
    const before = opts.before != null ? opts.before : 0;
    const after = opts.after != null ? opts.after : 20;
    const line = opts.line != null ? opts.line : 210;
    const borderBottom = opts.dottedBottom
      ? `<w:pBdr><w:bottom w:val="dotted" w:sz="4" w:space="1" w:color="333333"/></w:pBdr>`
      : '';
    return `<w:p><w:pPr>${jc}<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>${borderBottom}</w:pPr>${children}</w:p>`;
  }

  function imgDrawingXml(rId, docPrId, widthPx, heightPx, altText) {
    // 1 px at 96 dpi = 9525 EMUs
    const cx = Math.round(widthPx * 9525);
    const cy = Math.round(heightPx * 9525);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${docPrId}" name="${esc(altText)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${esc(altText)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }

  function cellBordersXml(b = {}) {
    const sides = ['top', 'left', 'bottom', 'right'];
    return `<w:tcBorders>${sides.map(s => {
      const spec = b[s];
      if (!spec) return '';
      if (spec === 'none') return `<w:${s} w:val="none"/>`;
      if (typeof spec === 'string') return `<w:${s} w:val="${spec}" w:sz="6" w:space="0" w:color="111111"/>`;
      return `<w:${s} w:val="${spec.val || 'single'}" w:sz="${spec.sz || 6}" w:space="0" w:color="${spec.color || '111111'}"/>`;
    }).join('')}</w:tcBorders>`;
  }

  function tcXml(content, width, opts = {}) {
    const span = opts.gridSpan ? `<w:gridSpan w:val="${opts.gridSpan}"/>` : '';
    const vMerge = opts.vMerge === 'restart'
      ? '<w:vMerge w:val="restart"/>'
      : opts.vMerge === 'continue'
        ? '<w:vMerge/>'
        : '';
    const vAlign = `<w:vAlign w:val="${opts.vAlign || 'top'}"/>`;
    const textDir = opts.vertical ? '<w:textDirection w:val="btLr"/>' : '';
    const shading = opts.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.fill}"/>` : '';
    const padT = opts.padT != null ? opts.padT : 45;
    const padB = opts.padB != null ? opts.padB : 45;
    const padL = opts.padL != null ? opts.padL : 80;
    const padR = opts.padR != null ? opts.padR : 80;
    const margins = `<w:tcMar><w:top w:w="${padT}" w:type="dxa"/><w:left w:w="${padL}" w:type="dxa"/><w:bottom w:w="${padB}" w:type="dxa"/><w:right w:w="${padR}" w:type="dxa"/></w:tcMar>`;
    const borders = opts.borders ? cellBordersXml(opts.borders) : '';
    return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${span}${vMerge}${borders}${shading}${margins}${textDir}${vAlign}</w:tcPr>${content}</w:tc>`;
  }

  function checkboxText(checked, label, opts = {}) {
    const box = checked ? '☑' : '☐';
    const sz = opts.size || 7.8;
    const labelRun = runXml(label + '  ', { size: sz, bold: !!opts.bold, font: 'Arial' });
    const boxRun = runXml(box, { size: sz + 1.4, bold: checked, font: 'Segoe UI Symbol', color: checked ? '0F2942' : '222222' });
    return labelRun + boxRun;
  }

  function buildCheckTable(columns, selectedSet, widths, opts = {}) {
    const maxRows = Math.max(...columns.map(c => c.length));
    const sz = opts.size || 7.6;
    const rows = [];
    for (let r = 0; r < maxRows; r++) {
      const cells = columns.map((col, cIdx) => {
        const item = col[r];
        if (!item) {
          return tcXml(paraXml('', { after: 0, line: 170 }), widths[cIdx], {
            padT: 18, padB: 18, padL: 40, padR: 40,
            borders: { top: 'none', bottom: 'none', left: 'none', right: 'none' }
          });
        }
        const isChecked = selectedSet.has(item.id);
        const box = isChecked ? '☑' : '☐';
        // Mini-layout: label on left, checkbox flush right inside inner borderless row
        const p = paraXml(
          runXml(item.fr, { size: sz, bold: isChecked }) +
          runXml('  ', { size: sz }) +
          runXml(box, { size: sz + 1.5, bold: isChecked, font: 'Segoe UI Symbol', color: isChecked ? '0F2942' : '222222' }),
          { after: 0, line: 185 }
        );
        return tcXml(p, widths[cIdx], {
          padT: 18, padB: 18, padL: 40, padR: 40,
          vAlign: 'center',
          borders: { top: 'none', bottom: 'none', left: 'none', right: 'none' }
        });
      });
      rows.push(`<w:tr>${cells.join('')}</w:tr>`);
    }
    const totalW = widths.reduce((a, b) => a + b, 0);
    return `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`;
  }

  function sigFieldParagraph(fields, sigData, opts = {}) {
    const parts = [];
    fields.forEach((f, idx) => {
      if (idx > 0) parts.push(runXml('    ', { size: 7.8 }));
      parts.push(runXml(f.label + ' ', { size: 7.8, bold: true }));
      if (f.type === 'visa' && f.rId) {
        parts.push(imgDrawingXml(f.rId, f.docPrId, 68, 22, 'Signature'));
      } else {
        const val = f.value ? String(f.value) : '________________';
        parts.push(runXml(val, { size: 8, bold: !!f.value, color: f.value ? '0F2942' : '777777' }));
      }
    });
    return paraXml(parts.join(''), { before: opts.before != null ? opts.before : 35, after: opts.after != null ? opts.after : 20, line: 220 });
  }

  function formatDateFR(isoDate) {
    if (!isoDate) return '';
    const m = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return isoDate;
    return `${m[3]}/${m[2]}/${m[1]}`;
  }

  function sideCellXml(label, vMerge) {
    const content = vMerge === 'restart'
      ? paraXml(runXml(label, { size: 8.5, bold: true, color: '0F2942' }), { align: 'center', after: 0, line: 180 })
      : paraXml('', { after: 0 });
    return tcXml(content, SIDE_W, {
      vMerge,
      vertical: true,
      vAlign: 'center',
      fill: 'F2F5F8',
      padT: 40, padB: 40, padL: 30, padR: 30,
      borders: {
        top: vMerge === 'restart' ? { val: 'single', sz: 8, color: '111111' } : 'none',
        bottom: { val: 'single', sz: 8, color: '111111' },
        left: { val: 'single', sz: 8, color: '111111' },
        right: { val: 'single', sz: 8, color: '111111' }
      }
    });
  }

  async function generateDocxBlob(permit, settings) {
    if (typeof JSZip === 'undefined') {
      throw new Error('JSZip library not loaded');
    }

    const zip = new JSZip();
    const mediaFiles = []; // { path, bytes, rId, ext }
    let nextRelId = 1;
    let nextDocPrId = 1;

    function addImage(dataUrl, prefix) {
      const parsed = dataUrlToUint8(dataUrl);
      if (!parsed) return null;
      const rId = `rId${nextRelId++}`;
      const fileName = `${prefix}.${parsed.ext}`;
      const path = `word/media/${fileName}`;
      mediaFiles.push({ path, fileName, bytes: parsed.bytes, rId, ext: parsed.ext });
      return { rId, docPrId: nextDocPrId++ };
    }

    // Logos (user custom or default GM SUD / HSE)
    const leftLogoUrl = (settings && settings.logoLeft) || (window.PTW_DEFAULT_LOGOS && window.PTW_DEFAULT_LOGOS.left);
    const rightLogoUrl = (settings && settings.logoRight) || (window.PTW_DEFAULT_LOGOS && window.PTW_DEFAULT_LOGOS.right);
    const leftImg = addImage(leftLogoUrl, 'logo_left');
    const rightImg = addImage(rightLogoUrl, 'logo_right');

    // Signatures (optional)
    const sigImgMap = {};
    const sigKeys = ['demandeur', 'approbateur', 'securite', 'chefTech', 'respExec', 'executant', 'closeExec', 'closeMaint'];
    sigKeys.forEach(k => {
      const dataUrl = permit.signatures && permit.signatures[k];
      if (dataUrl) {
        sigImgMap[k] = addImage(dataUrl, `sig_${k}`);
      }
    });

    const schema = window.GM_FORM_SCHEMA;
    const risksSet = new Set(permit.risks || []);
    const measuresSet = new Set(permit.measures || []);
    const securitySet = new Set(permit.security || []);

    const docTitle = (settings && settings.docTitleFr) || 'PERMIS DE TRAVAIL';
    const refText = permit.ref ? `N° : ${permit.ref}` : '';

    // ------------------------------------------------------------------
    // 1. HEADER TABLE (3 boxes: Left Logo | PERMIS DE TRAVAIL | Right HSE)
    // ------------------------------------------------------------------
    const hLeftW = 2400;
    const hRightW = 2400;
    const hCenterW = CONTENT_W - hLeftW - hRightW;
    const hBorder = { top: { sz: 8 }, bottom: { sz: 8 }, left: { sz: 8 }, right: { sz: 8 } };

    const leftLogoCell = tcXml(
      paraXml(leftImg ? imgDrawingXml(leftImg.rId, leftImg.docPrId, 118, 62, 'GM SUD') : runXml(settings.companyFr || 'GM SUD', { size: 11, bold: true }), { align: 'center', after: 0 }),
      hLeftW, { vAlign: 'center', borders: hBorder, padT: 40, padB: 40 }
    );
    const centerTitleCell = tcXml(
      paraXml(runXml(docTitle, { size: 17, bold: true, color: '0F172A' }), { align: 'center', after: refText ? 30 : 0, line: 240 }) +
      (refText ? paraXml(runXml(refText, { size: 8.5, bold: true, color: '334155' }), { align: 'center', after: 0, line: 180 }) : ''),
      hCenterW, { vAlign: 'center', borders: hBorder, padT: 50, padB: 50 }
    );
    const rightLogoCell = tcXml(
      paraXml(rightImg ? imgDrawingXml(rightImg.rId, rightImg.docPrId, 102, 60, 'HSE') : runXml('HSE', { size: 16, bold: true }), { align: 'center', after: 0 }),
      hRightW, { vAlign: 'center', borders: hBorder, padT: 40, padB: 40 }
    );

    const headerTable = `<w:tbl>
      <w:tblPr><w:tblW w:w="${CONTENT_W}" w:type="dxa"/><w:tblLayout w:type="fixed"/>
        <w:tblBorders><w:top w:val="single" w:sz="8" w:color="111111"/><w:left w:val="single" w:sz="8" w:color="111111"/><w:bottom w:val="single" w:sz="8" w:color="111111"/><w:right w:val="single" w:sz="8" w:color="111111"/><w:insideH w:val="single" w:sz="6" w:color="111111"/><w:insideV w:val="single" w:sz="6" w:color="111111"/></w:tblBorders>
      </w:tblPr>
      <w:tblGrid><w:gridCol w:w="${hLeftW}"/><w:gridCol w:w="${hCenterW}"/><w:gridCol w:w="${hRightW}"/></w:tblGrid>
      <w:tr>${leftLogoCell}${centerTitleCell}${rightLogoCell}</w:tr>
    </w:tbl>`;

    // ------------------------------------------------------------------
    // 2. MAIN FORM TABLE (Sidebar + Body with exact 5 sections)
    // ------------------------------------------------------------------
    const bSolid = { val: 'single', sz: 8, color: '111111' };
    const bThin = { val: 'single', sz: 4, color: '333333' };
    const boxBorders = { top: bSolid, bottom: bSolid, left: bSolid, right: bSolid };
    const innerRowBorder = { top: bThin, bottom: bThin, left: bSolid, right: bSolid };

    // Inner sub-widths for Demandeur Zone / Equipement / Date
    const col3W = [Math.floor(BODY_W * 0.34), Math.floor(BODY_W * 0.38), BODY_W - Math.floor(BODY_W * 0.34) - Math.floor(BODY_W * 0.38)];

    const zoneEquipDateTbl = `<w:tbl>
      <w:tblPr><w:tblW w:w="${BODY_W}" w:type="dxa"/><w:tblLayout w:type="fixed"/>
        <w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="single" w:sz="4" w:color="333333"/></w:tblBorders>
      </w:tblPr>
      <w:tblGrid>${col3W.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>
      <w:tr>
        ${tcXml(paraXml(runXml('Zone : ', { size: 8.5, bold: true }) + runXml(permit.zoneFr || '', { size: 8.5, color: '0F2942' }), { after: 0 }), col3W[0], { padT: 30, padB: 30, padL: 60, padR: 60 })}
        ${tcXml(paraXml(runXml('Equipement : ', { size: 8.5, bold: true }) + runXml(permit.equipementFr || '', { size: 8.5, color: '0F2942' }), { after: 0 }), col3W[1], { padT: 30, padB: 30, padL: 60, padR: 60 })}
        ${tcXml(paraXml(runXml('Date : ', { size: 8.5, bold: true }) + runXml(formatDateFR(permit.date), { size: 8.5, color: '0F2942' }), { after: 0 }), col3W[2], { padT: 30, padB: 30, padL: 60, padR: 60 })}
      </w:tr>
    </w:tbl>`;

    // Demandeur role + description + tools + sig
    const isMaint = permit.demandeurRole === 'maintenance' || permit.demandeurRole === 'both';
    const isProd = permit.demandeurRole === 'production' || permit.demandeurRole === 'both';

    const descText = (permit.descriptionFr || '').trim();
    const toolsText = (permit.toolsFr || '').trim();

    const demBody =
      paraXml(
        checkboxText(isMaint, 'CHEF DE SERVICE MAINTENANCE', { size: 8, bold: true }) +
        runXml('                    ', { size: 8 }) +
        checkboxText(isProd, 'DIRECTEUR PRODUCTION', { size: 8, bold: true }),
        { before: 20, after: 45, line: 200 }
      ) +
      paraXml(runXml('Description du travail ', { size: 8.2, bold: true }) + runXml(descText, { size: 8.5, color: '0F2942' }), { before: 20, after: 35, line: 240, dottedBottom: true }) +
      paraXml(runXml(descText.length > 95 ? '' : ' ', { size: 8 }), { after: 40, line: 220, dottedBottom: true }) +
      paraXml(runXml('Matériel à Utiliser : ', { size: 8.2, bold: true }) + runXml(toolsText, { size: 8.5, color: '0F2942' }), { before: 25, after: 35, line: 240, dottedBottom: true }) +
      paraXml(runXml(' ', { size: 8 }), { after: 35, line: 200, dottedBottom: true }) +
      sigFieldParagraph([
        { label: 'Nom:', value: (permit.demandeur || {}).nomFr },
        { label: 'Prénom:', value: (permit.demandeur || {}).prenomFr },
        { label: 'Service:', value: (permit.demandeur || {}).serviceFr },
        { label: 'Visa:', type: 'visa', rId: sigImgMap.demandeur && sigImgMap.demandeur.rId, docPrId: sigImgMap.demandeur && sigImgMap.demandeur.docPrId },
        { label: 'Date:', value: formatDateFR((permit.demandeur || {}).date || permit.date) }
      ], permit.demandeur, { before: 40, after: 10 });

    // Approbateur section: Risks + Measures + Attestation + Signature
    const riskWidths = [Math.floor(BODY_W * 0.29), Math.floor(BODY_W * 0.39), BODY_W - Math.floor(BODY_W * 0.29) - Math.floor(BODY_W * 0.39)];
    const measWidths = [Math.floor(BODY_W * 0.31), Math.floor(BODY_W * 0.36), BODY_W - Math.floor(BODY_W * 0.31) - Math.floor(BODY_W * 0.36)];

    const appRisksCell =
      paraXml(runXml('Les risques identifiés', { size: 8.5, bold: true, underline: true }), { before: 10, after: 30, line: 190 }) +
      buildCheckTable(schema.risksColumns, risksSet, riskWidths, { size: 7.7 }) +
      paraXml('', { after: 0, line: 60 });

    const appMeasuresCell =
      paraXml(runXml('Mesures à prendre', { size: 8.5, bold: true, underline: true }), { before: 10, after: 30, line: 190 }) +
      buildCheckTable(schema.measuresColumns, measuresSet, measWidths, { size: 7.7 }) +
      (permit.autresMesuresFr ? paraXml(runXml('Autres : ', { size: 7.6, bold: true }) + runXml(permit.autresMesuresFr, { size: 7.8, color: '0F2942' }), { before: 20, after: 20 }) : '') +
      paraXml(runXml("L'équipement et le lieu de travail ont été inspecté, les mesures de sécurité spécifiées dans ce permis ont été prises", { size: 7.6, italic: true }), { before: 55, after: 20, line: 190 }) +
      sigFieldParagraph([
        { label: 'Nom:', value: (permit.approbateur || {}).nomFr },
        { label: 'Prénom:', value: (permit.approbateur || {}).prenomFr },
        { label: 'Service:', value: (permit.approbateur || {}).serviceFr },
        { label: 'Visa:', type: 'visa', rId: sigImgMap.approbateur && sigImgMap.approbateur.rId, docPrId: sigImgMap.approbateur && sigImgMap.approbateur.docPrId },
        { label: 'Date:', value: formatDateFR((permit.approbateur || {}).date) }
      ], permit.approbateur, { before: 30, after: 10 });

    // Sécurité section
    const secWidths = [Math.floor(BODY_W * 0.36), Math.floor(BODY_W * 0.37), BODY_W - Math.floor(BODY_W * 0.36) - Math.floor(BODY_W * 0.37)];
    const secBody =
      buildCheckTable(schema.securityColumns, securitySet, secWidths, { size: 7.7 }) +
      paraXml(runXml('Autres : ', { size: 8, bold: true }) + runXml(permit.autresSecuriteFr || '', { size: 8.2, color: '0F2942' }), { before: 40, after: 35, line: 220, dottedBottom: true }) +
      sigFieldParagraph([
        { label: 'Nom:', value: (permit.securite || {}).nomFr },
        { label: 'Prénom:', value: (permit.securite || {}).prenomFr },
        { label: 'Visa:', type: 'visa', rId: sigImgMap.securite && sigImgMap.securite.rId, docPrId: sigImgMap.securite && sigImgMap.securite.docPrId },
        { label: 'Date:', value: formatDateFR((permit.securite || {}).date) },
        { label: 'Heure:', value: (permit.securite || {}).heure }
      ], permit.securite, { before: 35, after: 10 });

    // Début Du Travail (3 sub-blocks)
    const debut1 =
      paraXml(runXml("C/ sec technique: ", { size: 8, bold: true }) + runXml("l'équipement et les lieux du travail ont été inspectés les mesures spécifiées dans ce permis ont été prises", { size: 7.8 }), { before: 15, after: 20, line: 195 }) +
      sigFieldParagraph([
        { label: 'Nom:', value: (permit.chefTech || {}).nomFr },
        { label: 'Prénom:', value: (permit.chefTech || {}).prenomFr },
        { label: 'Visa:', type: 'visa', rId: sigImgMap.chefTech && sigImgMap.chefTech.rId, docPrId: sigImgMap.chefTech && sigImgMap.chefTech.docPrId },
        { label: 'Date:', value: formatDateFR((permit.chefTech || {}).date) }
      ], permit.chefTech, { before: 25, after: 10 });

    const debut2 =
      paraXml(runXml("Responsable de l'exécutant : ", { size: 8, bold: true }) + runXml("je déclare avoir pris connaissance des mesures prises dans cette autorisation et je m'engage à les faire respecter par l'ensemble de mon personnel.", { size: 7.8 }), { before: 15, after: 20, line: 195 }) +
      sigFieldParagraph([
        { label: 'Nom:', value: (permit.respExec || {}).nomFr },
        { label: 'Prénom:', value: (permit.respExec || {}).prenomFr },
        { label: 'Fonction:', value: (permit.respExec || {}).fonctionFr },
        { label: 'Visa :', type: 'visa', rId: sigImgMap.respExec && sigImgMap.respExec.rId, docPrId: sigImgMap.respExec && sigImgMap.respExec.docPrId }
      ], permit.respExec, { before: 20, after: 35 }) +
      paraXml(runXml('Exécutant du travail', { size: 8, bold: true, underline: true }), { before: 10, after: 15 }) +
      sigFieldParagraph([
        { label: 'Nom:', value: (permit.executant || {}).nomFr },
        { label: 'Prénom:', value: (permit.executant || {}).prenomFr },
        { label: 'Fonction:', value: (permit.executant || {}).fonctionFr },
        { label: 'Visa :', type: 'visa', rId: sigImgMap.executant && sigImgMap.executant.rId, docPrId: sigImgMap.executant && sigImgMap.executant.docPrId }
      ], permit.executant, { before: 15, after: 10 });

    // Fermeture
    const fermBody =
      paraXml(runXml('Fin de travail : ', { size: 8.1, bold: true }) + runXml('nous confirmons que le travail est terminé et que le matériel utilisé est dégagé de la zone de travail.', { size: 7.9 }), { before: 20, after: 45, line: 200 }) +
      sigFieldParagraph([
        { label: 'Exécutant du travail      Nom :', value: (permit.closeExec || {}).nomFr },
        { label: 'Prénom :', value: (permit.closeExec || {}).prenomFr },
        { label: 'Visa :', type: 'visa', rId: sigImgMap.closeExec && sigImgMap.closeExec.rId, docPrId: sigImgMap.closeExec && sigImgMap.closeExec.docPrId }
      ], permit.closeExec, { before: 35, after: 55 }) +
      sigFieldParagraph([
        { label: 'Chef de service maintenance   Nom :', value: (permit.closeMaint || {}).nomFr },
        { label: 'Prénom :', value: (permit.closeMaint || {}).prenomFr },
        { label: 'Visa :', type: 'visa', rId: sigImgMap.closeMaint && sigImgMap.closeMaint.rId, docPrId: sigImgMap.closeMaint && sigImgMap.closeMaint.docPrId }
      ], permit.closeMaint, { before: 35, after: 35 });

    // Assemble rows inside the master form table
    const mainTable = `<w:tbl>
      <w:tblPr>
        <w:tblW w:w="${CONTENT_W}" w:type="dxa"/>
        <w:tblLayout w:type="fixed"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="8" w:color="111111"/>
          <w:left w:val="single" w:sz="8" w:color="111111"/>
          <w:bottom w:val="single" w:sz="8" w:color="111111"/>
          <w:right w:val="single" w:sz="8" w:color="111111"/>
          <w:insideH w:val="single" w:sz="6" w:color="111111"/>
          <w:insideV w:val="single" w:sz="6" w:color="111111"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tblGrid><w:gridCol w:w="${SIDE_W}"/><w:gridCol w:w="${BODY_W}"/></w:tblGrid>

      <!-- DEMANDEUR -->
      <w:tr>${sideCellXml('Demandeur', 'restart')}${tcXml(zoneEquipDateTbl + paraXml('', { after: 0, line: 20 }), BODY_W, { padT: 0, padB: 0, padL: 0, padR: 0, borders: { top: bSolid, bottom: bThin, left: bSolid, right: bSolid } })}</w:tr>
      <w:tr>${sideCellXml('', 'continue')}${tcXml(demBody, BODY_W, { padT: 55, padB: 55, padL: 85, padR: 85, borders: { top: bThin, bottom: bSolid, left: bSolid, right: bSolid } })}</w:tr>

      <!-- APPROBATEUR -->
      <w:tr>${sideCellXml('Approbateur', 'restart')}${tcXml(appRisksCell, BODY_W, { padT: 50, padB: 45, padL: 85, padR: 85, borders: { top: bSolid, bottom: bThin, left: bSolid, right: bSolid } })}</w:tr>
      <w:tr>${sideCellXml('', 'continue')}${tcXml(appMeasuresCell, BODY_W, { padT: 50, padB: 55, padL: 85, padR: 85, borders: { top: bThin, bottom: bSolid, left: bSolid, right: bSolid } })}</w:tr>

      <!-- SÉCURITÉ -->
      <w:tr>${sideCellXml('Sécurité', 'restart')}${tcXml(secBody, BODY_W, { padT: 60, padB: 60, padL: 85, padR: 85, borders: boxBorders })}</w:tr>

      <!-- DÉBUT DU TRAVAIL -->
      <w:tr>${sideCellXml('Début Du Travail', 'restart')}${tcXml(debut1, BODY_W, { padT: 55, padB: 55, padL: 85, padR: 85, borders: { top: bSolid, bottom: bThin, left: bSolid, right: bSolid } })}</w:tr>
      <w:tr>${sideCellXml('', 'continue')}${tcXml(debut2, BODY_W, { padT: 55, padB: 55, padL: 85, padR: 85, borders: { top: bThin, bottom: bSolid, left: bSolid, right: bSolid } })}</w:tr>

      <!-- FERMETURE -->
      <w:tr>${sideCellXml('Fermeture', 'restart')}${tcXml(fermBody, BODY_W, { padT: 65, padB: 80, padL: 85, padR: 85, borders: boxBorders })}</w:tr>
    </w:tbl>`;

    // Build OOXML package files
    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
  <w:body>
    ${headerTable}
    ${paraXml(runXml(' ', { size: 4 }), { before: 0, after: 40, line: 100 })}
    ${mainTable}
    <w:sectPr>
      <w:pgSz w:w="${PAGE_W}" w:h="${PAGE_H}"/>
      <w:pgMar w:top="${MARGIN_TB}" w:right="${MARGIN_LR}" w:bottom="${MARGIN_TB}" w:left="${MARGIN_LR}" w:header="200" w:footer="200" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

    const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

    const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  ${mediaFiles.map(m => `<Relationship Id="${m.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.fileName}"/>`).join('\n  ')}
</Relationships>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="17"/><w:szCs w:val="17"/></w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="200" w:lineRule="auto"/></w:pPr></w:pPrDefault>
  </w:docDefaults>
</w:styles>`;

    zip.file('[Content_Types].xml', contentTypesXml);
    zip.file('_rels/.rels', rootRelsXml);
    zip.file('word/document.xml', documentXml);
    zip.file('word/styles.xml', stylesXml);
    zip.file('word/_rels/document.xml.rels', docRelsXml);
    mediaFiles.forEach(m => zip.file(m.path, m.bytes));

    return zip.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  async function downloadDocx(permit, settings) {
    const blob = await generateDocxBlob(permit, settings);
    const safeRef = (permit.ref || 'PERMIS_DE_TRAVAIL').replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `PERMIS_DE_TRAVAIL_${safeRef}.docx`;
    const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      const b64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = String(reader.result || '');
          const idx = res.indexOf(',');
          resolve(idx >= 0 ? res.slice(idx + 1) : res);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      window.AndroidBridge.saveFile(b64, fileName, mime);
      return fileName;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return fileName;
  }

  window.PTW_DOCX = {
    generateDocxBlob,
    downloadDocx
  };
})();
