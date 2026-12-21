const $ = (s) => document.querySelector(s);
export function layout() {
  document.title = "Highlands · World Asset Lab";
  document.querySelector("aside").hidden = true;
  const brand = $(".title");
  brand.querySelector("small").textContent = "Highlands";
  $("#animal").hidden = true;
  brand
    .querySelector("div")
    .insertAdjacentHTML("beforeend", "<strong>Asset Lab</strong>");
  $("header").insertAdjacentHTML(
    "beforeend",
    `
 <nav></nav><div class="row files"><button id="openAsset">Open</button><button id="saveAsset">Save project</button><button class="primary" id="exportAsset">Export GLB ↓</button></div>
 <input hidden id="assetFile" type="file" accept=".json"><input hidden id="models" type="file" multiple accept=".glb,.gltf,.bin,.png,.jpg,.jpeg,.webp">`,
  );
  $("main").insertAdjacentHTML(
    "afterbegin",
    `<div id="library">
 <div class="row between"><h1>Library</h1><span id="total"></span></div>
 <div class="row search"><input id="query" placeholder="Search assets or tags" type="search"><button id="stars" title="Favorites">☆</button></div>
 <div id="catalog"></div><button id="import">＋ Import model</button>
 <p class="hint">GLB or glTF with its local files</p></div>`,
  );
  $("main").insertAdjacentHTML(
    "beforeend",
    `<div id="inspector">
 <div class="row between"><h1>Inspector</h1><button id="backStep" title="Undo">↶</button><button id="nextStep" title="Redo">↷</button></div>
 <div class="row modes" id="pages"><button data-page="design">Design</button><button data-page="world">Scene</button><button data-page="stats">Inspect</button></div>
 <div id="design">
 <div class="row between"><span class="caption">Master seed</span><button id="clearDesign">Reset</button></div>
 <div class="row"><input id="master" maxlength="28" value="1"><button id="dice" title="Random seed">⚄</button><button id="rollAll">Generate</button></div>
 <div class="row"><select id="strengthLab"><option>Subtle</option><option selected>Natural</option><option>Distinctive</option><option>Magical</option></select><select id="batch"><option>4</option><option selected>8</option><option>16</option></select><button id="gridSeeds">Seed grid</button></div>
 <div id="properties"></div>
 <button id="rigEdit">Open rig editor ↗</button>
 <details><summary>Asset record</summary><div id="record"></div><button id="resume">Restore local draft</button><button id="approved">Export approved preset</button></details>
 </div>
 <div id="worldSettings" hidden></div><div id="stats" hidden><div id="performance"></div><div id="statsControls"></div></div>
 </div>`,
  );
  $("#stage").insertAdjacentHTML("beforebegin", '<div id="center"></div>');
  $("#center").append($("#stage"));
  $("#center").insertAdjacentHTML(
    "afterbegin",
    `<div class="bar row"><button title="Toggle library" id="left">◧</button>
 <select aria-label="Environment" id="habitat"></select><select aria-label="Weather" id="climate"></select>
 <button id="photo" title="Download screenshot">Capture</button><button title="Fullscreen" id="fullscreen">⛶</button><button title="Toggle inspector" id="right">◨</button></div>`,
  );
  $("#stage").insertAdjacentHTML(
    "beforeend",
    `<div id="label"><small id="type"></small><h1 id="subject"></h1></div>
 <div id="overlayStats"></div><div id="reference" hidden><img><b>Reference</b></div><input type="range" id="split" min="0" max="100" value="50" hidden>`,
  );
  $("#center").insertAdjacentHTML(
    "beforeend",
    `<div id="shelf"><div class="row"><span class="caption">Variants</span><button id="original">Original</button><div id="looks"></div>
 <button id="keepAsset">＋ Keep</button></div>
 <div class="row"><input placeholder="Variant name" maxlength="48" id="variantName"><button id="pin">Pin view</button><select aria-label="Compare" id="compare"><option>Single</option><option>Side by side</option><option>Wipe</option></select></div></div>`,
  );
  $("body").insertAdjacentHTML(
    "beforeend",
    `<dialog id="gallery"><div class="row between"><h1>Seed studies</h1><button id="finish">Close</button></div><p id="progress"></p><div id="tiles"></div></dialog>`,
  );
  $("#lab").textContent = "Return to design";
  $("#lab").hidden = true;
  $("#save").style.display = "none";
  $("#help").hidden = true;
}
