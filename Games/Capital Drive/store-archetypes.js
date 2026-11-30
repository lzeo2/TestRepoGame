import * as THREE from '../../assets/car-arcade/vendor/three.module.js';

// Franchise storefront archetypes: every mapped site of one parody chain
// shares ONE modelled brand front, varied per site (see storefronts-view.js).
// All parts are shallow frontage overlays in local facade coordinates
// (x along the frontage, y up from the ground, z out towards the street,
// z <= .90 and y+h/2 <= 2.90 so +-10% site jitter keeps the overlay inside the
// allocated unit and below the source building). Parts flow into the single
// mergeGeometries batch in storefronts-view.js; no per-site merge happens here.
// Colours are flat solids. Sign texts stay the original parody names.
const box = (x,y,z,w,h,d) => new THREE.BoxGeometry(w,h,d).translate(x,y,z);
const panel = (x,y,z,w,h) => new THREE.PlaneGeometry(w,h).translate(x,y,z);

// Shared glazed doorway with the standard door hardware and PULL plate slot.
function doorParts(w,leafTint) {
  const leafW=Math.min(1.5,w*.43),pullX=leafW*.29;
  return {pullX,parts:[
    {g:box(0,1.14,.155,leafW,2.24,.10),tint:leafTint},
    {g:panel(0,1.23,.215,leafW-.13,1.89),tint:0x526f79},
    {g:panel(0,1.99,.218,leafW-.15,.29),tint:0x94acb2},
    {g:panel(0,.49,.221,leafW-.15,.30),tint:0x3a505c},
    {g:panel(0,1.77,.226,leafW-.13,.043),tint:0x303e45},
    {g:box(pullX,1.07,.247,.042,.36,.038),tint:0xc5c4af},
    {g:box(pullX,1.38,.232,.145,.080,.018),tint:0x45524d},
  ]};
}
function leafWidth(w) {return Math.min(1.5,w*.43);}
// One merchandise display window on the chosen side, sill below it.
function displayParts(w,side,sillTint,y,h) {
  const margin=(w-leafWidth(w))/2,pw=Math.max(.24,Math.min(margin-.12,.95));
  const x=side*(leafWidth(w)/2+.06+pw/2);
  return [
    {g:panel(x,y,.212,pw,h),tint:0xffffff,display:side},
    {g:box(x,y-h/2-.03,.20,pw,.07,.09),tint:sillTint},
  ];
}

const RECIPES = {
  // Big-box grocer: trademark band over a deep awning, wide glazed entry,
  // roller loading dock at one end, louvered plant unit at the parapet.
  supermarket(w) {
    const {pullX,parts}=doorParts(w,0x394647);
    parts.push(
      {g:box(0,1.39,.075,w,2.78,.10),tint:0xa9a49b},
      {g:box(0,2.66,.16,w+.10,.38,.16),tint:0xd8d4c0},
      {g:box(0,2.50,.47,w+.08,.13,.72),tint:0xaa4948},
      ...displayParts(w,1,0x8f8a7c,1.30,1.70));
    const dw=Math.min(1.04,(w-leafWidth(w))/2-.10),dx=-(w/2)+dw/2+.06;
    parts.push(
      {g:box(dx,1.05,.185,dw,2.10,.05),tint:0x3c4346},
      {g:box(dx,.06,.34,dw+.06,.12,.30),tint:0x565754},
      {g:box(dx,.38,.60,.07,.76,.07),tint:0x84888a},
      {g:box(-w/2+.75,2.68,.30,.90,.28,.22),tint:0x6d716e},
      {g:box(-w/2+.75,2.72,.415,.84,.03,.012),tint:0x4d5152},
      {g:box(-w/2+.75,2.64,.415,.84,.03,.012),tint:0x4d5152});
    return {parts,sign:{y:2.66,z:.245,h:.34,w:w-.09,ink:0x54211f},pullX};
  },
  // Burger chain: bright fascia band, twin drive-thru window bumps, high windows.
  'fast-food'(w) {
    const {pullX,parts}=doorParts(w,0x333b3b);
    parts.push(
      {g:box(0,1.39,.075,w,2.78,.10),tint:0xb7b3a6},
      {g:box(0,2.66,.16,w+.10,.38,.16),tint:0xd9483b},
      {g:box(0,2.44,.17,w+.02,.06,.14),tint:0x8a2820});
    for(const side of[-1,1]) {
      const x=side*Math.max(.45,w*.28),bw=Math.min(.95,w*.30);
      parts.push(
        {g:box(x,1.55,.42,bw,1.10,.44),tint:0xcfcabb},
        {g:panel(x,1.55,.645,bw-.10,.86),tint:0x6f96a8,display:side},
        {g:panel(x,2.30,.20,.50,.28),tint:0x8fa9b5});
    }
    return {parts,sign:{y:2.66,z:.245,h:.34,w:w-.09,ink:0xfff9e0},pullX};
  },
  // Suburban newsagent: narrow front, magazine ledge, hanging sign bracket.
  newsagency(w) {
    const {pullX,parts}=doorParts(w,0x394647);
    parts.push(
      {g:box(0,1.39,.075,w,2.78,.10),tint:0xc2bbae},
      {g:box(0,2.62,.16,w,.50,.16),tint:0x51585a},
      {g:box(0,.62,.40,w*.72,.10,.34),tint:0x8a6f4e});
    for(let j=0;j<3;j++)
      parts.push({g:box((j-1)*Math.min(.50,w*.24),.74,.41,Math.min(.09,w*.05),.20,.02),tint:0xd8cfb8});
    const bx=w/2-.28;
    parts.push(
      {g:box(bx,2.30,.30,.05,.05,.40),tint:0x4a4a46},
      {g:box(bx,2.05,.44,.55,.30,.02),tint:0xe3ded0},
      ...displayParts(w,-1,0x8a6f4e,1.30,1.70));
    return {parts,sign:{y:2.62,z:.245,h:.42,w:w-.14,ink:0xfff9e0},pullX};
  },
  // Sushi bar: dark timber-look fascia, narrow glazed strips, fixed blade sign
  // (brand signage never takes the per-site hue shift).
  sushi(w) {
    const {pullX,parts}=doorParts(w,0x333b3b);
    parts.push(
      {g:box(0,1.39,.075,w,2.78,.10),tint:0xaca79a},
      {g:box(0,2.60,.16,w,.52,.16),tint:0x484d49});
    const x=w*.33;
    for(const z of[.35,.75])parts.push({g:box(x,2.33,z,.018,.18,.016),tint:0x565754,fixed:true});
    parts.push(
      {g:box(x,2.15,.55,.056,.24,.62),tint:0x50544f,fixed:true},
      {g:box(x,2.15,.55,.06,.20,.57),tint:0xe3ded0,fixed:true},
      {g:box(x,2.15,.48,.065,.045,.24),tint:0x97705e,fixed:true});
    for(const side of[-1,1])
      parts.push({g:panel(side*(leafWidth(w)/2+.14),1.30,.21,.16,1.80),tint:0x8b9b9b});
    return {parts,sign:{y:2.60,z:.245,h:.42,w:w-.14,ink:0xe8dfc4},pullX};
  },
  // Boot retailer: plain retail box with high display windows at walking pace.
  boots(w) {
    const {pullX,parts}=doorParts(w,0x394647);
    parts.push(
      {g:box(0,1.39,.075,w,2.78,.10),tint:0xb5ab9c},
      {g:box(0,2.62,.16,w,.50,.16),tint:0x4a4038},
      ...displayParts(w,-1,0x6b5b4a,1.60,1.45),
      ...displayParts(w,1,0x6b5b4a,1.60,1.45));
    return {parts,sign:{y:2.62,z:.245,h:.42,w:w-.14,ink:0xe8dfcc},pullX};
  },
  // Wholefoods: green fascia with a crate-lined produce front.
  wholefoods(w) {
    const {pullX,parts}=doorParts(w,0x394647);
    parts.push(
      {g:box(0,1.39,.075,w,2.78,.10),tint:0xa58563},
      {g:box(0,2.62,.16,w,.52,.16),tint:0x5e6c5a});
    const cw=Math.min(.42,Math.max(.18,(w-leafWidth(w))/4-.06));
    for(const side of[-1,1])for(let j=0;j<2;j++)
      parts.push({g:box(side*(leafWidth(w)/2+.08+cw/2+j*(cw+.06)),.28,.35,cw,.34,.40),tint:j?0xa8875a:0xb99a6b});
    parts.push(
      ...displayParts(w,-1,0x8a6f4e,1.45,1.50),
      ...displayParts(w,1,0x8a6f4e,1.45,1.50));
    return {parts,sign:{y:2.62,z:.245,h:.42,w:w-.14,ink:0xf2efdd},pullX};
  },
};

export const ARCHETYPES = Object.freeze(
  Object.fromEntries(Object.entries(RECIPES).map(([id,recipe]) => [id, Object.freeze({id,recipe})])));

// Parody chain classification. 'Coals'/'Coals Dickson' are the two Coles
// parody sites and the Super/Supa names the other supermarket parodies; each
// shares the single big-box brand front. Everything else keeps the generic
// hand-rolled facade path in storefronts-view.js.
export function storeArchetype(store) {
  const name=(store.name||'').toLowerCase();
  if(store.type==='food' && (/sup/.test(name) || name.startsWith('coals'))) return 'supermarket';
  if(name.includes('mac')) return 'fast-food';
  if(name.includes('news')) return 'newsagency';
  if(name.includes('sushi')) return 'sushi';
  if(name.includes('boots')) return 'boots';
  if(name.includes('wholefoods')) return 'wholefoods';
  return null;
}

function hashId(id) {
  let hash=0;
  for(const c of String(id)) hash=(hash*31+c.charCodeAt(0))>>>0;
  return hash;
}
// Per-site variation seeded by the store id: footprint jitter within +-10%,
// facade lightness within +-4%, base wear 4-13%. Deterministic per id.
export function siteVariation(store) {
  const hash=hashId(store.id);
  return Object.freeze({
    widthScale:1+((hash%21)-10)/100,
    heightScale:1+(((hash>>>5)%21)-10)/100,
    lightness:(((hash>>>10)%9)-4)/100,
    wear:.04+((hash>>>15)%9)*.012,
  });
}
