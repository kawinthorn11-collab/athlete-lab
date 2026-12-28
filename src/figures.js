// Landmarks in a 200 × 150 side elevation: head, shoulder, hip,
// knee, heel, toe, elbow and hand. Optional rear leg and fixed support.
const stand = [96, 22, 96, 40, 96, 77, 99, 105, 98, 134, 115, 134];
const supine = [25, 119, 45, 120, 95, 120, 122, 85, 145, 132, 164, 132];
const low = [112, 54, 102, 71, 76, 99, 115, 103, 98, 134, 115, 134];
const rig = {
  squat: [[...low, 116, 88, 119, 66], [...stand, 113, 58, 111, 36], "db"],
  air: [
    [...low, 129, 71, 156, 71],
    [...stand, 123, 40, 150, 40],
  ],
  floor: [[...supine, 52, 128, 52, 98], [...supine, 45, 90, 45, 60], "db"],
  pullover: [[...supine, 18, 108, 4, 82], [...supine, 50, 90, 45, 60], "db"],
  row: [
    [143, 45, 127, 52, 82, 69, 98, 101, 91, 134, 110, 134, 127, 82, 127, 109],
    [143, 45, 127, 52, 82, 69, 98, 101, 91, 134, 110, 134, 101, 36, 95, 66],
    "db",
    "bench",
  ],
  bridge: [
    [...supine, 69, 128, 90, 130],
    [25, 119, 45, 120, 85, 99, 122, 80, 145, 132, 164, 132, 69, 128, 90, 130],
  ],
  hinge: [
    [134, 60, 116, 60, 72, 76, 96, 101, 98, 134, 115, 134, 118, 86, 118, 111],
    [...stand, 100, 65, 104, 91],
    "db",
  ],
  wall: [
    [155, 27, 144, 44, 126, 76, 110, 105, 94, 134, 113, 134, 139, 70, 167, 49],
    [120, 20, 115.5, 39, 107, 76, 101, 105, 94, 134, 113, 134, 144, 44, 167, 49],
    null,
    "wall",
  ],
  split: [
    [
      109, 45, 105, 61, 97, 99, 132, 103, 124, 134, 141, 134, 122, 79, 134, 60,
      68, 124, 40, 121, 51, 134,
    ],
    [
      102, 22, 102, 40, 100, 78, 118, 103, 124, 134, 141, 134, 119, 58, 131, 39,
      78, 101, 40, 121, 51, 134,
    ],
  ],
  raise: [
    [...stand, 121, 54, 149, 54],
    [107, 12, 107, 30, 107, 67, 108, 95, 103, 123, 115, 134, 128, 62, 149, 54],
    null,
    "rail",
  ],
  seated: [
    [68, 40, 68, 58, 68, 98, 108, 98, 108, 134, 125, 134, 79, 80, 101, 92],
    [68, 40, 68, 58, 68, 98, 106, 87, 111, 123, 125, 134, 79, 80, 101, 81],
    null,
    "seat",
  ],
  curl: [[...stand, 101, 67, 104, 94], [...stand, 101, 67, 118, 45], "db"],
  press: [
    [95, 38, 95, 54, 95, 88, 102, 110, 99, 134, 116, 134, 118, 66, 118, 41],
    [95, 38, 95, 54, 95, 88, 102, 110, 99, 134, 116, 134, 104, 31, 101, 8],
    "db",
  ],
  w: [
    [
      100, 37, 100, 56, 100, 93, 90, 114, 86, 135, 83, 141, 64, 79, 47, 49, 110,
      114, 114, 135, 117, 141,
    ],
    [
      100, 37, 100, 56, 100, 93, 90, 114, 86, 135, 83, 141, 73, 68, 56, 38, 110,
      114, 114, 135, 117, 141,
    ],
    null,
    "top",
  ],
};
rig.kneePush = [
  [162, 91, 143, 98, 93, 113, 48, 131, 25, 103, 13, 106, 111, 105, 137, 134],
  [154, 53, 138, 67, 91, 100, 48, 131, 25, 103, 13, 106, 137, 101, 137, 134],
];
rig.squeeze = [...rig.curl.slice(0, 2), null, "resist"];
rig.thigh = rig.row.map((x) => (x === "bench" ? "thigh" : x));
rig.barcurl = [...rig.curl.slice(0, 2), "bar"];
rig.assisted = [
  [
    100, 50, 100, 64, 100, 97, 81, 111, 87, 134, 104, 134, 119, 39, 128, 15,
    119, 111, 113, 134, 128, 134,
  ],
  [
    108, 12, 102, 29, 100, 71, 93, 102, 87, 134, 104, 134, 127, 48, 128, 15,
    109, 102, 113, 134, 128, 134,
  ],
  null,
  "pull",
];
rig.freehinge = [
  [...rig.hinge[0].slice(0, 12), 98, 80, 78, 77],
  [...stand, 78, 60, 96, 77],
];
rig.reverse = [
  [...rig.w[0].slice(0, 12), 76, 81, 70, 107, ...rig.w[0].slice(16)],
  [...rig.w[0].slice(0, 12), 65, 56, 36, 56, ...rig.w[0].slice(16)],
  null,
  "top",
];
// For a plane facing the camera the second limbs are explicit. Support limbs
// remain on the floor in the side views. t increases on the exhale.
Object.assign(rig,{
  barRow:[...rig.row.slice(0,2),'bar'],
  barRdl:[...rig.hinge.slice(0,2),'bar'],
  curlUp:[...rig.curl.slice(0,2),'db','palm'],
  pushup:[[172,96,151,103,94,115,54,125,24,126,25,134,116,104,145,134],[156,50,142,67,88,91,53,109,24,126,25,134,141,100,145,134]],
  lunge:[
    [127,47,116,65,99,102,136,103,132,134,149,134,134,78,137,54,84,130,45,118,56,134],
    [119,22,116,40,113,77,127,104,132,134,149,134,134,55,137,31,106,104,103,134,120,134]
  ],
  sumo:[
    [100,40,100,58,100,97,67,105,62,134,48,134,76,72,98,66,133,105,138,134,152,134],
    [100,23,100,41,100,79,80,106,62,134,48,134,76,55,98,49,120,106,138,134,152,134],null,"face"
  ],
  lateral:[
    [65,43,64,60,69,96,44,103,46,134,36,134,42,78,64,69,105,115,144,134,154,134],
    [96,24,96,42,96,80,72,107,46,134,36,134,74,60,96,51,121,107,144,134,154,134],null,"face"
  ],
  sideRaise:[[100,23,100,41,100,78,90,106,85,134,76,134,80,65,76,91,110,106,115,134,124,134],[100,23,100,41,100,78,90,106,85,134,76,134,55,41,27,43,110,106,115,134,124,134],"pair","face"],
  rear:[[100,43,100,59,100,83,85,108,83,134,75,134,80,75,76,90,115,108,117,134,125,134],[100,43,100,59,100,83,85,108,83,134,75,134,55,59,29,61,115,108,117,134,125,134],"pair","face"],
  step:[[85,34,85,52,85,87,64,103,61,134,49,134,59,62,42,47,106,103,109,134,121,134],[121,34,121,52,121,87,87,103,61,134,49,134,95,62,78,47,148,103,162,134,174,134],null,"face"],
  march:[[96,22,96,40,96,77,99,105,98,134,115,134,119,64,144,47,86,105,86,134,103,134],[96,22,96,40,96,77,99,105,98,134,115,134,74,61,87,78,128,77,129,109,148,109]],
  ankle:[[139,45,132,63,119,100,156,103,140,134,159,134,154,83,147,97,96,130,59,129,46,134],[115,41,113,59,104,96,137,103,140,134,159,134,135,79,128,93,96,130,59,129,46,134]],
  deadbug:[[49,119,69,122,111,122,112,88,145,88,157,82,70,95,71,68,102,88,135,88,147,82],[49,119,69,122,111,122,112,88,145,88,157,82,43,113,17,113,144,109,177,118,188,112]],
  bird:[[149,64,128,64,77,64,77,101,77,134,65,134,128,98,128,134,77,99,42,103,30,108],[149,64,128,64,77,64,77,101,77,134,65,134,155,64,181,64,43,64,10,64,4,69]],
  cat:[[156,78,139,90,85,89,85,131,45,131,32,134,139,112,139,134],[149,103,139,89,85,89,85,131,45,131,32,134,139,112,139,134]]
});
// Bird dog: planted shin rests on the mat, opposite knee unfolds in space.
for(const track of rig.bird){
 track.splice(0,12,148,72,128,82,77,82,77,130,39,130,26,134);
}

const link = (a, b, width, color) =>
  `<path d="M${a}L${b}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const dot = (c, r, fill) =>
  `<circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="${fill}"/>`;
// Rotating a limb around its joint keeps its length constant throughout a
// repetition. With hands or feet planted, solve for the intermediate joint.
function reach([x, y], length, degrees) {
  const rad = (degrees * Math.PI) / 180;
  return [x + length * Math.cos(rad), y + length * Math.sin(rad)];
}
function joint([x, y], [x2, y2], upper, lower, side = 1) {
  const dx = x2 - x,
    dy = y2 - y,
    d = Math.hypot(dx, dy);
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const across = side * Math.sqrt(Math.max(0, upper * upper - along * along));
  return [
    x + (along * dx - across * dy) / d,
    y + (along * dy + across * dx) / d,
  ];
}
export function poseAt(id, t) {
  const [a, b] = rig[id];
  const pts = a.map((v, i) => v + (b[i] - v) * t);
  let [head, sh, hip, knee, heel, toe, elbow, hand, k2, h2, t2] = Array.from(
    { length: 11 },
    (_, i) => pts.slice(i * 2, i * 2 + 2),
  );
  if (["barcurl", "curl", "squeeze","curlUp"].includes(id)) {
    hand = reach(elbow, 27, 84 - 137 * t);
  } else if (id==="floor") {
    elbow=reach(sh,30,-90*t);
    hand=reach(elbow,30,-90);
  } else if (id === "pullover") {
    for (const point of [head, sh, hip, knee, heel, toe]) point[0] += 12;
    elbow = reach(sh, 30, -153 + 57 * t);
    hand = reach(elbow, 30, -124 + 39 * t);
  } else if (["row","thigh","barRow"].includes(id)) {
    elbow = reach(sh, 30, 90 + 114 * t);
    hand = reach(elbow, 28, 90 + 11 * t);
    if (id === "thigh") {
      h2 = [59, 134];
      t2 = [76, 134];
      k2 = joint(hip, h2, 35, 36, -1);
    }
  } else if (id === "w" || id === "reverse") {
    const shoulder = [85, 56];
    elbow = reach(shoulder, 27, id === "w" ? 132 + 20 * t : 112 + 68 * t);
    hand = reach(elbow, 26, id === "w" ? 236 + 4 * t : 101 + 79 * t);
  } else if (id === "press") {
    hand = [119 - 18 * t, 41 - 34 * t];
    elbow = joint(sh, hand, 24, 24);
  } else if (id === "wall") {
    elbow = joint(sh, hand, 26, 27);
  } else if (id === "kneePush") {
    elbow = joint(sh, hand, 35, 34);
  } else if (id === "assisted") {
    head[0] = 100;
    sh[0] = 100;
    elbow = joint(sh, hand, 29, 28.5);
  } else if (id === "air" || id === "squat") {
    knee = joint(hip, heel, 28.65, 28.55, -1);
  } else if (["hinge","barRdl","freehinge"].includes(id)) {
    hip = [76 + 20 * t, 83 - 6 * t];
    knee = joint(hip, heel, 28.65, 28.55, -1);
    sh = reach(hip, 37, -23 - 67 * t);
    head = reach(sh, 18, -23 - 67 * t);
    if (id !== "freehinge") {
      elbow = reach(sh, 25, 94 - 12 * t);
      hand = reach(elbow, 26, 96 - 15 * t);
    } else {
      hand = hip.slice();
      elbow = joint(sh, hand, 23, 23);
    }
  }
  if (id==="lunge"){
    knee=joint(hip,heel,37,31,-1);
    h2[1]-=8*Math.sin(t*Math.PI);
    t2[1]-=14*Math.sin(t*Math.PI);
    k2=joint(hip,h2,34,33,-1)
  }else if(id==="sumo"||id==="lateral"){
    // The flexed knee moves toward the camera in the frontal projection.
    // Keep the unloaded leg long and each planted knee above its own foot.
    if(id==="sumo"){
      knee=[64+16*t,104+3*t];k2=[200-knee[0],knee[1]];
    }else{
      knee=[45+25*t,101+6*t];
      k2=[(hip[0]+h2[0])/2,(hip[1]+h2[1])/2];
    }
  }else if(id==="step"){
    // The trailing foot follows late, never crossing the lead foot.
    const lead=Math.min(1,2*t),trail=Math.max(0,2*t-1);
    const foot=(start,f)=>[start+36*(.5-.5*Math.cos(Math.PI*f)),134-5*Math.sin(Math.PI*f)];
    heel=foot(60,trail);toe=[heel[0]-12,heel[1]];
    h2=foot(110,lead);t2=[h2[0]+12,h2[1]];
    knee=[heel[0]+4,106-(134-heel[1])*.5];
    k2=[h2[0]-4,106-(134-h2[1])*.5];
  }else if(id==="sideRaise"||id==="rear"){
    const p=[sh[0]-15,sh[1]],a=103+77*t;
    const foreshorten = id==="rear"?.55+.45*t:1;
    elbow=reach(p,29*foreshorten,a);
    hand=reach(elbow,26*foreshorten,a-10);
  }else if(id==="pushup"){
    sh=reach(heel,129,-10-18*t);
    head=reach(sh,21,-10-18*t);
    hip=reach(heel,71,-10-18*t);
    knee=reach(heel,34,-10-18*t);
    elbow=joint(sh,hand,35,35,1);
  }else if(id==="deadbug"){
    elbow=reach(sh,27,-87-78*t);
    hand=reach(elbow,27,-87-83*t);
    k2=reach(hip,34,-106+87*t);
    h2=reach(k2,33,17*t);
    t2=reach(h2,12,-28);
  }else if(id==="bird"){
    elbow=reach(sh,26,90-74*t);
    hand=reach(elbow,26,90-91*t);
    k2=reach(hip,37,94+86*t);
    h2=reach(k2,31,164+16*t);
    t2=reach(h2,8,147);
  }else if(id==="march"){
    k2=reach(hip,32,105-105*t);
    h2=reach(k2,26,94-6*t);
    t2=reach(h2,15,-4);
    elbow=reach(sh,27,46+80*t);
    hand=reach(elbow,25,-28+74*t)
  }else if(id==="ankle"){
    knee=joint(hip,heel,32,33,-1);
    hand=[knee[0]-6,knee[1]-5];elbow=joint(sh,hand,23,24,-1);
  }
  return [head, sh, hip, knee, heel, toe, elbow, hand, k2, h2, t2].map((p) =>
    p.map((v) => Math.round(v * 10) / 10),
  );
}
export function draw(id, t = 1) {
  const [, , weight, support] = rig[id];
  const [head, sh, hip, knee, heel, toe, elbow, hand, k2, h2, t2] = poseAt(
    id,
    t,
  );
  const otherHand = [hand[0] + 1, hand[1] - 6];
  const lime = "#bffa4b",
    white = "#efefe6",
    shadow = "#737971",
    grey = "#515750";
  const leg = (k, h, f, c) =>
    link(hip, k, 14, c) + link(k, h, 10, c) + link(h, f, 8, c);
  const arm = (e, h, c, shoulder = sh) =>
    link(shoulder, e, 10, c) + link(e, h, 8, c) + dot(h, 4, c);
  const mirror = ([x, y]) => [200 - x, y];
  const shoulders=support==="face";
  const s1=[sh[0]-15,sh[1]],s2=[sh[0]+15,sh[1]];
  const reflect=([x,y])=>[2*sh[0]-x,y];
  const disc=(p)=>dot(p,9,grey)+dot(p,6,"#151815")+dot(p,2,white);
  return (
    (id==="deadbug"?arm([68,96],[68,69],shadow):id==="bird"?arm([128,108],[128,134],shadow):id==="march"?arm(reach(sh,27,126-80*t),reach(reach(sh,27,126-80*t),25,46-74*t),shadow):"")+
    (support === "top" ? "" : link([10, 139], [190, 139], 2, grey)) +
    (support === "resist"
      ? arm(joint(sh, otherHand, 27, 27), otherHand, shadow)
      : support === "wall"
        ? link([172, 10], [172, 138], 5, grey)
        : support === "rail"
          ? link([154, 10], [154, 138], 5, grey)
          : support === "pull"
            ? link([46, 13], [154, 13], 5, grey) +
              arm([200 - elbow[0], elbow[1]], [72, 15], shadow)
            : support === "thigh"
              ? arm([119, 78], [94, 94], shadow)
              : support === "bench"
                ? link([139, 96], [187, 96], 9, grey) +
                  link([166, 97], [166, 138], 6, grey) +
                  arm([145, 69], [154, 88], shadow)
                : support === "seat"
                  ? link([45, 109], [83, 109], 7, grey) +
                    link([60, 111], [60, 138], 6, grey)
                  : "") +
    (k2.length ? leg(k2, h2, t2, shadow) : "") +
    leg(knee, heel, toe, white) +
    (id==="cat"?`<path d="M${hip}Q112,${112-61*t} ${sh}" fill="none" stroke="${white}" stroke-width="18" stroke-linecap="round"/>`:link(sh, hip, 21, white)) +
    link(hip, knee, 14, shadow) +
    link(sh, head, 8, white) +
    dot(head, 10, white) +
    (support === "top"
      ? link([85, 56], [115, 56], 14, white) +
        arm(mirror(elbow), mirror(hand), lime, [115, 56]) +
        arm(elbow, hand, lime, [85, 56])
      : shoulders? link(s1,s2,14,white)+arm(reflect(elbow),reflect(hand),lime,s2)+arm(elbow,hand,lime,s1):arm(elbow, hand, lime)) +
    (support==="palm"?link([hand[0]-9,hand[1]+8],[hand[0]+8,hand[1]+8],3,lime):"")+
    (weight==="pair"?disc(reflect(hand)):"")+
    dot(sh, 3, "#242722") +
    dot(knee, 3, lime) +
    dot(hip, 3, lime) +
    (weight === "bar"
      ? link([hand[0] - 8, hand[1]], [hand[0] + 10, hand[1]], 5, white) +
        dot(hand, 10, grey) +
        dot(hand, 3, white)
      : weight
        ? dot(hand, 9, grey) + dot(hand, 6, "#151815") + dot(hand, 2, white)
        : "")
  );
}
export const drawn = (id) => id in rig;
export const figure = (id, t = 1) =>
  `<svg viewBox="0 0 200 150" aria-hidden="true" class="pose">${draw(id, t)}</svg>`;
