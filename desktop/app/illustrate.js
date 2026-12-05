/* Program illustrations drawn in code (flat SVG scenes), derived from what each
   program is about. Consistent style, no downloads, no photo credits needed.
   MF.programArt(program) -> '<svg ...>' sized to fill its box. */
(function () {
  window.MF = window.MF || {};

  var PAL = {
    grant: { bg: '#1E7A4F', bg2: '#25905D', fg: '#F7F9F6', ac: '#E3A33B' },
    microloan: { bg: '#1A6EA8', bg2: '#2280C2', fg: '#F7F9F6', ac: '#E3A33B' },
    crowdfunded_loan: { bg: '#1A6EA8', bg2: '#2280C2', fg: '#F7F9F6', ac: '#F2C46B' },
    competition: { bg: '#6D4596', bg2: '#7E55AA', fg: '#F7F9F6', ac: '#E3A33B' }
  };

  function sceneFor(p) {
    var s = ((p.name || '') + ' ' + (p.story || '') + ' ' + (p.provider || '')).toLowerCase();
    if (/vandal|graffiti|broken window|security/.test(s)) return 'shield';
    if (/accessib|ada\b|barrier|disab/.test(s)) return 'ramp';
    if (/disaster|fire|accident|emergency|flood/.test(s)) return 'fire';
    if (/energy|green|solar|efficien|electric/.test(s)) return 'solar';
    if (/family leave|paid family|parental|child/.test(s)) return 'family';
    if (/hero|veteran|first responder|military/.test(s)) return 'star';
    if (/women|woman|amber|female/.test(s)) return 'woman';
    if (/food truck|taqueria|restaurant|kitchen|food/.test(s)) return 'truck';
    if (/tailor|sew|garment|alteration/.test(s)) return 'sewing';
    if (/bike|bicycle|repair/.test(s)) return 'bike';
    if (/downtown|vibran|corridor|storefront|façade|facade|commercial/.test(s)) return 'storefront';
    if (/crowd|kiva|lenders/.test(s) || p.type === 'crowdfunded_loan') return 'crowd';
    if (/fellowship|grant program|growth/.test(s) && p.type === 'grant') return 'sprout';
    if (p.type === 'competition') return 'trophy';
    if (p.type === 'microloan' || /loan|guarantee|capital|fund/.test(s)) return 'coins';
    return 'storefront';
  }

  // Each scene draws on a 320x240 canvas.
  function draw(scene, c) {
    var F = c.fg, A = c.ac, B = c.bg;
    switch (scene) {
      case 'shield': return '<path d="M160 48 L222 72 V122 C222 160 196 186 160 200 C124 186 98 160 98 122 V72 Z" fill="' + F + '"/>' +
        '<path d="M132 124 L152 144 L190 104" fill="none" stroke="' + B + '" stroke-width="12" stroke-linecap="square"/>' +
        '<rect x="40" y="168" width="44" height="34" fill="' + A + '"/><rect x="236" y="150" width="44" height="52" fill="' + A + '" opacity=".75"/>';
      case 'ramp': return '<rect x="40" y="190" width="240" height="10" fill="' + F + '"/>' +
        '<path d="M60 190 L230 120 L230 190 Z" fill="' + F + '" opacity=".35"/>' +
        '<rect x="196" y="70" width="70" height="120" fill="' + F + '"/><rect x="214" y="96" width="34" height="94" fill="' + B + '"/>' +
        '<circle cx="118" cy="98" r="11" fill="' + A + '"/><path d="M118 112 V140 H146 L156 166" fill="none" stroke="' + A + '" stroke-width="9"/>' +
        '<circle cx="116" cy="160" r="22" fill="none" stroke="' + A + '" stroke-width="8"/>';
      case 'fire': return '<path d="M70 120 L160 60 L250 120 V196 H70 Z" fill="' + F + '"/><rect x="140" y="146" width="40" height="50" fill="' + B + '"/>' +
        '<path d="M232 196 C204 190 196 162 214 140 C214 156 224 160 228 150 C230 134 240 122 254 112 C250 134 270 146 268 170 C266 186 252 196 232 196 Z" fill="' + A + '"/>';
      case 'solar': return '<circle cx="232" cy="70" r="26" fill="' + A + '"/>' +
        '<g stroke="' + A + '" stroke-width="6"><line x1="232" y1="28" x2="232" y2="38"/><line x1="274" y1="70" x2="264" y2="70"/><line x1="262" y1="40" x2="255" y2="47"/></g>' +
        '<path d="M56 186 L96 108 H220 L180 186 Z" fill="' + F + '"/>' +
        '<g stroke="' + B + '" stroke-width="5"><line x1="116" y1="108" x2="76" y2="186"/><line x1="140" y1="108" x2="100" y2="186"/><line x1="164" y1="108" x2="124" y2="186"/><line x1="188" y1="108" x2="148" y2="186"/><line x1="76" y1="147" x2="200" y2="147"/></g>' +
        '<rect x="112" y="186" width="10" height="20" fill="' + F + '"/>';
      case 'family': return '<circle cx="112" cy="86" r="20" fill="' + F + '"/><rect x="90" y="112" width="44" height="80" fill="' + F + '"/>' +
        '<circle cx="208" cy="86" r="20" fill="' + F + '"/><rect x="186" y="112" width="44" height="80" fill="' + F + '"/>' +
        '<circle cx="160" cy="126" r="15" fill="' + A + '"/><rect x="144" y="146" width="32" height="46" fill="' + A + '"/>' +
        '<path d="M160 52 C150 40 132 46 136 60 C140 72 160 80 160 80 C160 80 180 72 184 60 C188 46 170 40 160 52 Z" fill="' + A + '"/>';
      case 'star': return '<path d="M160 44 L180 100 L240 100 L192 134 L210 192 L160 158 L110 192 L128 134 L80 100 L140 100 Z" fill="' + F + '"/>' +
        '<circle cx="160" cy="120" r="18" fill="' + A + '"/>';
      case 'woman': return '<circle cx="160" cy="80" r="28" fill="' + F + '"/><path d="M110 200 C112 146 134 120 160 120 C186 120 208 146 210 200 Z" fill="' + F + '"/>' +
        '<path d="M132 70 C132 44 188 44 188 70 C188 52 132 52 132 70 Z" fill="' + A + '"/>' +
        '<rect x="226" y="124" width="54" height="54" fill="' + A + '"/><path d="M240 150 L250 160 L268 140" fill="none" stroke="' + B + '" stroke-width="6"/>';
      case 'truck': return '<rect x="44" y="96" width="170" height="86" fill="' + F + '"/><rect x="214" y="122" width="62" height="60" fill="' + F + '"/>' +
        '<rect x="226" y="132" width="36" height="24" fill="' + B + '" opacity=".55"/>' +
        '<rect x="66" y="112" width="96" height="40" fill="' + B + '" opacity=".55"/>' +
        '<path d="M56 96 H174 L166 80 H64 Z" fill="' + A + '"/>' +
        '<circle cx="90" cy="186" r="18" fill="' + B + '" stroke="' + F + '" stroke-width="6"/><circle cx="236" cy="186" r="18" fill="' + B + '" stroke="' + F + '" stroke-width="6"/>';
      case 'sewing': return '<rect x="70" y="80" width="170" height="34" fill="' + F + '"/><rect x="206" y="114" width="34" height="62" fill="' + F + '"/>' +
        '<rect x="60" y="176" width="200" height="20" fill="' + F + '"/><rect x="96" y="114" width="8" height="40" fill="' + F + '"/>' +
        '<circle cx="250" cy="96" r="16" fill="' + A + '"/>' +
        '<path d="M100 160 C130 176 160 150 196 168" fill="none" stroke="' + A + '" stroke-width="5" stroke-dasharray="8 6"/>';
      case 'bike': return '<circle cx="100" cy="160" r="38" fill="none" stroke="' + F + '" stroke-width="9"/><circle cx="224" cy="160" r="38" fill="none" stroke="' + F + '" stroke-width="9"/>' +
        '<path d="M100 160 L140 104 L196 104 L224 160 M140 104 L162 160 L196 104 M128 90 H154" fill="none" stroke="' + F + '" stroke-width="8"/>' +
        '<path d="M196 104 L206 82 H226" fill="none" stroke="' + A + '" stroke-width="8"/><circle cx="162" cy="160" r="8" fill="' + A + '"/>';
      case 'storefront': return '<rect x="58" y="78" width="204" height="124" fill="' + F + '"/>' +
        '<path d="M50 78 H270 L258 54 H62 Z" fill="' + A + '"/>' +
        '<g fill="' + B + '" opacity=".8"><rect x="58" y="78" width="25" height="18"/><rect x="108" y="78" width="25" height="18"/><rect x="158" y="78" width="25" height="18"/><rect x="208" y="78" width="25" height="18"/></g>' +
        '<rect x="80" y="116" width="78" height="56" fill="' + B + '" opacity=".55"/><rect x="180" y="116" width="58" height="86" fill="' + B + '"/>' +
        '<circle cx="226" cy="160" r="4" fill="' + A + '"/>';
      case 'crowd': return '<circle cx="104" cy="104" r="20" fill="' + F + '"/><path d="M72 196 C74 152 88 134 104 134 C120 134 134 152 136 196 Z" fill="' + F + '"/>' +
        '<circle cx="216" cy="104" r="20" fill="' + F + '"/><path d="M184 196 C186 152 200 134 216 134 C232 134 246 152 248 196 Z" fill="' + F + '"/>' +
        '<circle cx="160" cy="92" r="24" fill="' + F + '"/><path d="M122 196 C124 146 140 126 160 126 C180 126 196 146 198 196 Z" fill="' + F + '"/>' +
        '<path d="M160 58 C152 48 136 52 139 64 C142 74 160 82 160 82 C160 82 178 74 181 64 C184 52 168 48 160 58 Z" fill="' + A + '"/>';
      case 'sprout': return '<rect x="110" y="160" width="100" height="42" fill="' + F + '"/>' +
        '<path d="M160 160 V100" stroke="' + F + '" stroke-width="8"/>' +
        '<path d="M160 116 C132 116 116 98 116 74 C142 74 160 92 160 116 Z" fill="' + A + '"/><path d="M160 104 C188 104 204 86 204 62 C178 62 160 80 160 104 Z" fill="' + F + '"/>';
      case 'trophy': return '<path d="M118 56 H202 V96 C202 128 184 146 160 146 C136 146 118 128 118 96 Z" fill="' + A + '"/>' +
        '<path d="M118 70 H90 C90 100 104 112 120 112 M202 70 H230 C230 100 216 112 200 112" fill="none" stroke="' + A + '" stroke-width="8"/>' +
        '<rect x="150" y="146" width="20" height="28" fill="' + F + '"/><rect x="118" y="174" width="84" height="22" fill="' + F + '"/>';
      default: /* coins */ return '<g fill="' + F + '"><ellipse cx="120" cy="178" rx="48" ry="14"/><rect x="72" y="150" width="96" height="28"/><ellipse cx="120" cy="150" rx="48" ry="14"/>' +
        '<rect x="72" y="122" width="96" height="28"/><ellipse cx="120" cy="122" rx="48" ry="14"/></g>' +
        '<g fill="' + B + '" opacity=".35"><rect x="72" y="148" width="96" height="3"/><rect x="72" y="120" width="96" height="3"/></g>' +
        '<ellipse cx="214" cy="178" rx="40" ry="12" fill="' + A + '"/><rect x="174" y="156" width="80" height="22" fill="' + A + '"/><ellipse cx="214" cy="156" rx="40" ry="12" fill="' + A + '"/>' +
        '<path d="M196 112 L230 78 M212 78 H230 V96" fill="none" stroke="' + F + '" stroke-width="8"/>';
    }
  }

  MF.programArt = function (p) {
    p = p || {};
    var c = PAL[p.type] || PAL.grant;
    var scene = sceneFor(p);
    return '<svg class="program-art" viewBox="0 0 320 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + (MF.esc ? MF.esc(p.name || 'Program') : 'Program') + ' illustration">' +
      '<rect width="320" height="240" fill="' + c.bg + '"/>' +
      '<circle cx="290" cy="20" r="90" fill="' + c.bg2 + '"/><rect y="202" width="320" height="38" fill="' + c.bg2 + '"/>' +
      draw(scene, c) + '</svg>';
  };
  MF.programArtScene = sceneFor;
})();
