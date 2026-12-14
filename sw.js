var CACHE = 'taskly-v11';
var ASSETS = ['./', './index.html', './icon.svg', './manifest.json'];

var pendingReminders = [];

self.addEventListener('install', function(e) {
  e.waitUntil(caches.open(CACHE).then(function(c) { return c.addAll(ASSETS); }));
  self.skipWaiting();
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(k) { return k !== CACHE; }).map(function(k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(e) {
  e.respondWith(
    caches.match(e.request).then(function(r) { return r || fetch(e.request); })
  );
});

self.addEventListener('message', function(e) {
  if (e.data && e.data.type === 'SYNC_REMINDERS') {
    pendingReminders = e.data.reminders || [];
    scheduleCheck();
  }
});

self.addEventListener('notificationclick', function(e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(function(clients) {
      for (var i = 0; i < clients.length; i++) {
        if (clients[i].url.indexOf('taskly') !== -1) {
          return clients[i].focus();
        }
      }
      return self.clients.openWindow('./');
    })
  );
});

var checkTimer = null;

function scheduleCheck() {
  if (checkTimer) clearTimeout(checkTimer);
  checkRemindersInSW();
}

function checkRemindersInSW() {
  var now = new Date().getTime();
  var fired = [];

  pendingReminders.forEach(function(r) {
    var remTime = new Date(r.time).getTime();
    if (remTime <= now) {
      self.registration.showNotification('Taskly - Reminder!', {
        body: r.title,
        icon: './icon.svg',
        tag: 'taskly-' + r.id,
        vibrate: [300, 100, 300, 100, 300],
        silent: false,
        requireInteraction: true,
        actions: [{ action: 'open', title: 'Open' }, { action: 'done', title: 'Done' }]
      });
      fired.push(r.id);
    }
  });

  if (fired.length > 0) {
    pendingReminders = pendingReminders.filter(function(r) {
      return fired.indexOf(r.id) === -1;
    });
  }

  if (pendingReminders.length > 0) {
    checkTimer = setTimeout(checkRemindersInSW, 15000);
  }
}
