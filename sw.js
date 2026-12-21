/* NOAH MAKER — offline cache */
const CACHE = 'noah-maker-v0.9.25-1';

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/data.js',
  'js/audio.js',
  'js/store.js',
  'js/game.js',
  'js/ui.js',
  'js/app.js',
  'assets/ui/icon-192.png',
  'assets/ui/icon-512.png',
  'assets/face/joy.jpg',
  'assets/face/laugh.jpg',
  'assets/face/surprise.jpg',
  'assets/face/curious.jpg',
  'assets/face/sleep.jpg',
  'assets/face/sad.jpg',
  'assets/face/shy.jpg',
  'assets/face/resolve.jpg',
  'assets/card/study.jpg',
  'assets/card/music.jpg',
  'assets/card/art.jpg',
  'assets/card/cook.jpg',
  'assets/card/book.jpg',
  'assets/card/alchemy.jpg',
  'assets/card/scene_cat.jpg',
  'assets/card/flower.jpg',
  'assets/card/scene_wave.jpg',
  'assets/card/scene_mug.jpg',
  'assets/card/scene_cheer.jpg',
  'assets/char/hero.jpg',
  'assets/char/hero2.jpg',
  'assets/char/body_front.jpg',
  'assets/char/body_three4.jpg',
  'assets/char/body_side.jpg',
  'assets/char/body_back.jpg',
  'assets/map/world.jpg',
  'assets/world/plaza.jpg',
  'assets/world/market.jpg',
  'assets/world/forest.jpg',
  'assets/world/lake.jpg',
  'assets/world/palace.jpg',
  'assets/world/school.jpg',
  'assets/world/path.jpg',
  'assets/world/beacon.jpg',
  'assets/world/hill.jpg',
  'assets/world/ruin_hall.jpg',
  'assets/world/ruin_altar.jpg',
  'assets/world/npc_ria.jpg',
  'assets/world/npc_sera.jpg',
  'assets/world/npc_haru.jpg',
  'assets/world/npc_luka.jpg',
  'assets/world/npc_mir.jpg',
  'assets/world/npc_arin.jpg',
  'assets/world/npc_kail.jpg',
  'assets/world/npc_haena.jpg',
  'assets/world/npc_haram.jpg',
  'assets/room/bedroom.jpg',
  'assets/room/spring.jpg',
  'assets/room/summer.jpg',
  'assets/room/autumn.jpg',
  'assets/room/winter.jpg',
  'assets/outfit/lineup.jpg',
  'assets/outfit/accessories.jpg',
  'assets/outfit/furniture.jpg',
  'assets/props/acc_beret.jpg',
  'assets/props/acc_ribbon.jpg',
  'assets/props/acc_cat.jpg',
  'assets/props/acc_flower.jpg',
  'assets/props/acc_headset.jpg',
  'assets/props/acc_tiara.jpg',
  'assets/props/rug.jpg',
  'assets/props/lamp.jpg',
  'assets/props/plant.jpg',
  'assets/props/bookshelf.jpg',
  'assets/props/curtain.jpg',
  'assets/props/vanity.jpg',
  'assets/props/piano.jpg',
  'assets/props/desk.jpg',
  'assets/outfit/wear_school.jpg',
  'assets/outfit/wear_dress.jpg',
  'assets/outfit/wear_hanbok.jpg',
  'assets/outfit/wear_robe.jpg',
  'assets/outfit/wear_cape.jpg',
  'assets/outfit/wear_stage.jpg',
  'assets/ending/star_guardian.jpg',
  'assets/ending/wanderer.jpg',
  'assets/ending/idol.jpg',
  'assets/ending/princess.jpg',
  'assets/ending/musician.jpg',
  'assets/ending/mage.jpg',
  'assets/ending/scholar.jpg',
  'assets/ending/knight.jpg',
  'assets/ending/artist.jpg',
  'assets/ending/chef.jpg',
  'assets/ending/diplomat.jpg',
  'assets/ending/merchant.jpg',
  'assets/ending/healer.jpg',
  'assets/ending/florist.jpg',
  'assets/ending/ordinary.jpg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match('index.html'));
    })
  );
});
