import crypto from 'node:crypto';
import { insertUser, getUserByName, getUserById } from './db.js';
import { DEFAULT_EQUIPPED, DEFAULT_OWNED } from './cosmetics.js';
import { defaultStats } from './progression.js';

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password, salt, expected) {
  const { hash } = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(expected, 'hex'));
}

export function createGuest(username) {
  const id = `u_${crypto.randomUUID()}`;
  // Guests get an unusable random password: they can never log in elsewhere.
  const { hash, salt } = hashPassword(crypto.randomBytes(24).toString('hex'));
  let name = (username || guestName()).trim().slice(0, 20) || guestName();
  if (getUserByName(name)) {
    let i = 2;
    while (getUserByName(`${name.slice(0, 17)}${i}`) && i < 1000) i++;
    name = `${name.slice(0, 17)}${i}`;
  }
  const user = {
    id,
    username: name,
    passwordHash: hash,
    salt,
    xp: 0,
    coins: 250,
    ownedCosmetics: [...DEFAULT_OWNED],
    equipped: { ...DEFAULT_EQUIPPED },
    achievements: [],
    stats: defaultStats(),
    isGuest: true,
  };
  insertUser(user);
  return getUserById(id);
}

export function guestName() {
  const adjectives = ['Swift', 'Quiet', 'Bold', 'Clever', 'Silent', 'Cosmic', 'Lucky', 'Fierce'];
  const nouns = ['Knight', 'Rook', 'Pawn', 'Bishop', 'Queen', 'King'];
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]}${nouns[Math.floor(Math.random() * nouns.length)]}${Math.floor(Math.random() * 900 + 100)}`;
}

export function registerUser(username, password) {
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
    return { error: 'Username must be 3-20 letters, numbers, or underscores' };
  }
  if (typeof password !== 'string' || password.length < 6) {
    return { error: 'Password must be at least 6 characters' };
  }
  if (getUserByName(username)) return { error: 'That username is taken' };
  const id = `u_${crypto.randomUUID()}`;
  const { hash, salt } = hashPassword(password);
  insertUser({
    id,
    username,
    passwordHash: hash,
    salt,
    xp: 0,
    coins: 250,
    ownedCosmetics: [...DEFAULT_OWNED],
    equipped: { ...DEFAULT_EQUIPPED },
    achievements: [],
    stats: defaultStats(),
    isGuest: false,
    isAdmin: username.toLowerCase() === 'cgucks',
  });
  return { user: getUserById(id) };
}

export function loginUser(username, password) {
  const user = getUserByName(username);
  if (!user) return { error: 'Invalid username or password' };
  if (user.isGuest) return { error: 'Guest accounts cannot log in from another device' };
  if (!verifyPassword(password, user.salt, user.passwordHash)) return { error: 'Invalid username or password' };
  if (user.banned) return { error: 'This account is banned' };
  return { user };
}
