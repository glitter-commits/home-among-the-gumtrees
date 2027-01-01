import * as T from './vendor/three.module.js';
import { bushAudio } from './bush-audio.js';

export const sites = [
  {id:'jetty', area:'bay', x:6, z:-2, worldX:174, worldZ:34, name:'Wattle Cove jetty', hint:'Beside the fishermen, towards the lantern.', note:'A line of wet footprints ends at the last plank. A pelican waits below.'},
  {id:'rocks', area:'bay', x:-6, z:2, worldX:162, worldZ:38, name:'Tidal rocks', hint:'Wattle Cove · search the boulders left of the boats.', note:'The tide has left a tiny sea behind. A crab slips under a ribbon of kelp.'},
  {id:'pool', area:'creek', x:-5, z:2.6, worldX:91, worldZ:-5.4, name:'Billabong', hint:'The creek · follow the near bank past the bridge.', note:'A blue dragonfly patrols the still water in the old bend.'},
  {id:'view', area:'lookout', x:2, z:0, worldX:-93.5, worldZ:-92, name:'Gumtree lookout', hint:'Find the bench overlooking the bush.', note:'From the bench the whole valley looks blue through the gum leaves.'},
  {id:'shed', area:'ridge', x:-4, z:12, worldX:-12, worldZ:18, name:'Heritage shed', hint:'The village paddock · by the old stable yard.', note:'Horseshoe nails mark the doorframe where the old stock saddle hung.'},
  {id:'grove', area:'ridge', x:10, z:52, worldX:-86, worldZ:-40, name:'Ghost gum trail', hint:'The ridge track · pale trunks above the valley.', note:'Strips of bark hang from a pale trunk. They rattle like paper in the wind.'}
];
const sitePos = (site, world) => world ? [site.worldX, site.worldZ] : [site.x, site.z];

export function fieldGuide(bar, state, saveFind, walk) {
  const found = new Set(sites.filter(s => state.discoveries?.includes(s.id)).map(s => s.id));
  const guide = document.createElement('div');
  guide.className = 'field-guide';
  guide.innerHTML = `<button aria-expanded="false"></button><button aria-pressed="false">Ambience off</button>
    <section hidden><h3>Field journal</h3><p>Approach the turquoise diamonds to collect notes.</p><div></div></section>
    <output role="status"></output>`;
  bar.prepend(guide);
  const [toggle, sound] = guide.querySelectorAll('button');
  const audio = bushAudio(sound);
  const panel = guide.querySelector('section'), notice = guide.querySelector('output');
  let markers = [], timer, worldMode = false;
  function refresh() {
    toggle.textContent = 'Journal ' + found.size + '/' + sites.length;
    panel.querySelector('div').replaceChildren(...sites.map(s => {
      const here = markers.some(m => m.site === s);
      const row = document.createElement(here && walk ? 'button' : 'div');
      const done = found.has(s.id);
      row.innerHTML = `<strong>${done ? '✓' : '◇'} ${s.name}${here ? walk ? ' · Walk here' : ' · Nearby' : ''}</strong>${done ? s.note : s.hint}`;
      if (here && walk) row.onclick = () => { toggle.click(); const mark = markers.find(m => m.site === s); walk(mark?.beacon.position.x ?? s.x, mark?.beacon.position.z ?? s.z); };
      return row;
    }));
  }
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  };
  return {
    enter(group, area, height = () => 0) {
      audio.setPlace(area === 'world' ? 'ridge' : area);
      worldMode = area === 'world';
      const world = worldMode;
      markers = sites.filter(s => world || s.area === area).map(site => {
        const [sx, sz] = sitePos(site, world);
        const beacon = new T.Group();
        const gem = new T.Mesh(new T.OctahedronGeometry(.29), new T.MeshBasicMaterial({color:0x65ffe4, toneMapped:false}));
        gem.scale.y = 1.55;
        const halo = new T.Mesh(new T.TorusGeometry(.57,.032,6,32), new T.MeshBasicMaterial({color:0xffedb0}));
        beacon.add(gem, halo);
        beacon.position.set(sx, height(sx,sz) + 1.8, sz);
        group.add(beacon);
        beacon.visible = !found.has(site.id);
        return {site, beacon};
      });
      refresh();
    },
    update(position, camera) {
      for (const {site, beacon} of markers) {
        if (!beacon.visible) continue;
        beacon.quaternion.copy(camera.quaternion);
        const [sx, sz] = sitePos(site, worldMode);
        if (Math.hypot(position.x-sx, position.z-sz) > (walk ? 1.15 : 2.3)) continue;
        beacon.visible = false;
        found.add(site.id);
        const complete = found.size === sites.length;
        saveFind([...found], complete);
        refresh();
        notice.textContent = (complete ? 'Journal complete · ' : 'New note · ') + site.name;
        clearTimeout(timer);
        timer = setTimeout(() => notice.textContent = '', 3500);
      }
    },
    setPlace(id) { audio.setPlace(id); },
    close() { clearTimeout(timer); audio.close(); }
  };
}
