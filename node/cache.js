// cache.js
import Memcached from 'memcached';

const MEMCACHED_HOST = process.env.MEMCACHED_HOST || 'memcached';
const MEMCACHED_PORT = process.env.MEMCACHED_PORT || 11211;
const MEMCACHED_TTL = process.env.MEMCACHED_TTL || 60; // durée par défaut 60 sec

// Connexion au service memcached (le nom "memcached" correspond au service Docker)
const memcached = new Memcached(`${MEMCACHED_HOST}:${MEMCACHED_PORT}`, {
  retries: 10,
  retry: 10000,
  remove: true
});

// Log de connexion
console.log(`💾 Connexion à Memcached sur ${MEMCACHED_HOST}:${MEMCACHED_PORT}`);

// Petite fonction utilitaire pour simplifier les appels
export const cache = {
  get: (key) => {
    return new Promise((resolve, reject) => {
      memcached.get(key, (err, data) => {
        if (err) return reject(err);
        resolve(data);
      });
    });
  },

  set: (key, value, ttl = MEMCACHED_TTL) => {
    return new Promise((resolve, reject) => {
      const numericTtl = Number(ttl) || 60; // 🔧 conversion sécurisée
      memcached.set(key, value, numericTtl, (err) => {
        if (err) return reject(err);
        resolve(true);
      });
    });
  },


  del: (key) => {
    return new Promise((resolve, reject) => {
      memcached.del(key, (err) => {
        if (err) return reject(err);
        resolve(true);
      });
    });
  }
};
