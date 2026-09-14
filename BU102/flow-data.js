/* BU102 — Micropropagation: what this flow is made of.
   The shared engine in ../flow-engine.js reads this; stage text lives in stage-details.js. */
window.FLOW_CONFIG = {
  bu: 'BU102',
  repo: 'chadapaffy/ProcessCap',
  branch: 'main',
  connections: [
    {from:'node-start', to:'node-stage1'},
    {from:'node-stage1', to:'node-stage2'},
    {from:'node-stage2', to:'node-stage3'},
    {from:'node-stage3', to:'node-stage4'},
    {from:'node-stage4', to:'node-stage5'},
    {from:'node-stage5', to:'node-stage6'},
    {from:'node-stage6', to:'node-stage7'},
    {from:'node-stage7', to:'node-stage8'},
    {from:'node-stage8', to:'node-stage9'},
    {from:'node-stage9', to:'node-decision9'},
    // Production's sub-culture line is entered only by the 10A loop at connector Ⓐ
    {from:'node-pd-stage5', to:'node-pd-stage6'},
    {from:'node-pd-stage6', to:'node-pd-stage7'},
    {from:'node-pd-stage7', to:'node-pd-stage8'},
    {from:'node-pd-stage8', to:'node-pd-stage9'},
    {from:'node-pd-stage9', to:'node-pd-split'},
    {from:'node-decision9', to:'node-rd-split', label:'40%'},
    {from:'node-decision9', to:'node-pd-split', label:'60%'},
    {from:'node-rd-split', to:'node-rd-10a', label:'50%', labelDx:-34},
    {from:'node-rd-split', to:'node-rd-10b', label:'50%'},
    {from:'node-pd-split', to:'node-pd-10a', label:'50%', labelDx:-34},
    {from:'node-pd-split', to:'node-pd-10b', label:'50%'},
    {from:'node-rd-10b', to:'node-hard-rd-11'},
    {from:'node-pd-10b', to:'node-hard-pd-11'},
    {from:'node-hard-rd-11', to:'node-hard-rd-12'},
    {from:'node-hard-rd-12', to:'node-hard-rd-13'},
    {from:'node-hard-pd-11', to:'node-hard-pd-12'},
    {from:'node-hard-pd-12', to:'node-hard-pd-13'},
    {from:'node-hard-rd-13', to:'node-stage14', label:'ส่งต่อ'},
    {from:'node-hard-pd-13', to:'node-stage14', label:'ส่งต่อ'},
    {from:'node-stage14', to:'node-stage15'},
    {from:'node-stage15', to:'node-stage16'},
    {from:'node-stage16', to:'node-end'}
  ]
};
