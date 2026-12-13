// Cosmetic catalog. Everything is earned with coins or unlocked through progression.
// No real-money purchases exist anywhere in this project.

export const COSMETICS = [
  // Board themes
  { id: 'board-wood', type: 'board', name: 'Classic Wood', price: 0, rarity: 'common', description: 'Warm walnut and maple.' },
  { id: 'board-dark', type: 'board', name: 'Midnight', price: 0, rarity: 'common', description: 'The default dark theme.' },
  { id: 'board-marble', type: 'board', name: 'Marble Hall', price: 350, rarity: 'rare', description: 'Polished stone with gold trim.' },
  { id: 'board-neon', type: 'board', name: 'Neon Grid', price: 450, rarity: 'rare', description: 'Synthwave glow under every square.' },
  { id: 'board-galaxy', type: 'board', name: 'Galaxy', price: 600, rarity: 'epic', description: 'A board floating in deep space.' },
  { id: 'board-cyber', type: 'board', name: 'Cyberpunk', price: 550, rarity: 'epic', description: 'Chrome, magenta, and rain.' },
  { id: 'board-nature', type: 'board', name: 'Forest Floor', price: 300, rarity: 'rare', description: 'Mossy greens and soft earth.' },
  { id: 'board-minimal', type: 'board', name: 'Minimalist', price: 200, rarity: 'common', description: 'Two shades of calm.' },
  { id: 'board-aurora', type: 'board', name: 'Aurora', price: 700, rarity: 'legendary', description: 'Animated northern lights.' },
  { id: 'board-ocean', type: 'board', name: 'Ocean', price: 0, rarity: 'common', description: 'Cool blue waves. Free.' },
  { id: 'board-sunset', type: 'board', name: 'Sunset', price: 0, rarity: 'common', description: 'Warm evening light. Free.' },
  { id: 'board-mint', type: 'board', name: 'Mint', price: 0, rarity: 'common', description: 'Fresh and green. Free.' },
  { id: 'board-rose', type: 'board', name: 'Rosewood', price: 0, rarity: 'common', description: 'Soft rose tones. Free.' },
  { id: 'board-royal', type: 'board', name: 'Royal Court', price: 0, rarity: 'common', description: 'Deep indigo and silver. Free.' },
  { id: 'board-lava', type: 'board', name: 'Lava', price: 420, rarity: 'epic', description: 'Molten glow from below.' },
  { id: 'board-ice', type: 'board', name: 'Glacier', price: 380, rarity: 'rare', description: 'Frozen light and crystal blue.' },

  // Piece sets
  { id: 'pieces-classic', type: 'pieces', name: 'Staunton Classic', price: 0, rarity: 'common', description: 'The timeless silhouette.' },
  { id: 'pieces-modern', type: 'pieces', name: 'Modern', price: 0, rarity: 'common', description: 'Clean geometric shapes.' },
  { id: 'pieces-glass', type: 'pieces', name: 'Glass', price: 400, rarity: 'rare', description: 'Frosted, translucent pieces.' },
  { id: 'pieces-gold', type: 'pieces', name: 'Gold Leaf', price: 650, rarity: 'epic', description: 'Gilded and gleaming.' },
  { id: 'pieces-silver', type: 'pieces', name: 'Sterling', price: 350, rarity: 'rare', description: 'Cool silver polish.' },
  { id: 'pieces-neon', type: 'pieces', name: 'Neon Pulse', price: 500, rarity: 'epic', description: 'Bright outlines that hum.' },
  { id: 'pieces-future', type: 'pieces', name: 'Futuristic', price: 550, rarity: 'epic', description: 'Angular, chrome, and fast.' },
  { id: 'pieces-pixel', type: 'pieces', name: 'Pixel Art', price: 250, rarity: 'common', description: '8-bit charm.' },
  { id: 'pieces-cartoon', type: 'pieces', name: 'Cartoon', price: 300, rarity: 'rare', description: 'Bouncy and friendly.' },
  { id: 'pieces-fantasy', type: 'pieces', name: 'Fantasy', price: 600, rarity: 'epic', description: 'Runes and ornate curves.' },
  { id: 'pieces-wood', type: 'pieces', name: 'Carved Wood', price: 0, rarity: 'common', description: 'Hand-carved warm wood. Free.' },
  { id: 'pieces-cyber', type: 'pieces', name: 'Cyber', price: 0, rarity: 'common', description: 'Glowing cyan and magenta. Free.' },
  { id: 'pieces-mono', type: 'pieces', name: 'Mono', price: 0, rarity: 'common', description: 'Pure black and white. Free.' },
  { id: 'pieces-royal', type: 'pieces', name: 'Royal', price: 320, rarity: 'rare', description: 'Gold on violet.' },
  { id: 'pieces-emerald', type: 'pieces', name: 'Emerald', price: 300, rarity: 'rare', description: 'Polished green stone.' },
  { id: 'pieces-ruby', type: 'pieces', name: 'Ruby', price: 400, rarity: 'epic', description: 'Deep red with a fiery glow.' },
  { id: 'pieces-obsidian', type: 'pieces', name: 'Obsidian', price: 520, rarity: 'epic', description: 'Black glass, silver edge.' },
  { id: 'pieces-outline', type: 'pieces', name: 'Outline', price: 0, rarity: 'common', description: 'Clean line-art pieces. Free.' },
  { id: 'pieces-bold', type: 'pieces', name: 'Bold Filled', price: 0, rarity: 'common', description: 'Heavy, high-contrast silhouettes. Free.' },
  { id: 'pieces-dotted', type: 'pieces', name: 'Dotted Crown', price: 0, rarity: 'common', description: 'Little jewels on every crown. Free.' },
  { id: 'pieces-flame', type: 'pieces', name: 'Flame', price: 350, rarity: 'rare', description: 'A burning crest on the royal pieces.' },
  { id: 'pieces-heart', type: 'pieces', name: 'Heart', price: 400, rarity: 'epic', description: 'A softer, romantic royal family.' },
  { id: 'pieces-cross', type: 'pieces', name: 'Cathedral', price: 450, rarity: 'epic', description: 'Stone-carved with a cross finial.' },
  { id: 'pieces-custom', type: 'pieces', name: 'My Custom Set', price: 0, rarity: 'common', description: 'Pieces you drew yourself in the studio.' },

  // Sound packs
  { id: 'sound-classic', type: 'sound', name: 'Classic', price: 0, rarity: 'common', description: 'Crisp wooden clicks.' },
  { id: 'sound-crystal', type: 'sound', name: 'Crystal', price: 250, rarity: 'rare', description: 'Glassy chimes.' },
  { id: 'sound-retro', type: 'sound', name: 'Retro Arcade', price: 300, rarity: 'rare', description: 'Chiptune blips.' },
  { id: 'sound-deep', type: 'sound', name: 'Deep Space', price: 350, rarity: 'epic', description: 'Low cinematic booms.' },

  // Avatars
  { id: 'avatar-knight', type: 'avatar', name: 'Knight', price: 0, rarity: 'common', emoji: '♞' },
  { id: 'avatar-queen', type: 'avatar', name: 'Queen', price: 0, rarity: 'common', emoji: '♛' },
  { id: 'avatar-king', type: 'avatar', name: 'King', price: 120, rarity: 'common', emoji: '♚' },
  { id: 'avatar-wizard', type: 'avatar', name: 'Wizard', price: 300, rarity: 'rare', emoji: '🧙' },
  { id: 'avatar-robot', type: 'avatar', name: 'Robot', price: 300, rarity: 'rare', emoji: '🤖' },
  { id: 'avatar-dragon', type: 'avatar', name: 'Dragon', price: 600, rarity: 'epic', emoji: '🐉' },
  { id: 'avatar-phoenix', type: 'avatar', name: 'Phoenix', price: 800, rarity: 'legendary', emoji: '🔥' },

  // Profile backgrounds
  { id: 'bg-default', type: 'background', name: 'Slate', price: 0, rarity: 'common', gradient: 'linear-gradient(135deg,#0f172a,#1e293b)' },
  { id: 'bg-emerald', type: 'background', name: 'Emerald Hall', price: 200, rarity: 'common', gradient: 'linear-gradient(135deg,#022c22,#064e3b)' },
  { id: 'bg-sunset', type: 'background', name: 'Sunset', price: 350, rarity: 'rare', gradient: 'linear-gradient(135deg,#4c0519,#9a3412)' },
  { id: 'bg-royal', type: 'background', name: 'Royal', price: 450, rarity: 'rare', gradient: 'linear-gradient(135deg,#1e1b4b,#4c1d95)' },
  { id: 'bg-galaxy', type: 'background', name: 'Galaxy', price: 700, rarity: 'epic', gradient: 'radial-gradient(circle at 20% 20%,#312e81,#020617 60%)' },

  // Cursor effects
  { id: 'cursor-default', type: 'cursor', name: 'Default', price: 0, rarity: 'common' },
  { id: 'cursor-glow', type: 'cursor', name: 'Glow Trail', price: 250, rarity: 'rare' },
  { id: 'cursor-sparkle', type: 'cursor', name: 'Sparkles', price: 450, rarity: 'epic' },
  { id: 'cursor-knight', type: 'cursor', name: 'Knight Trail', price: 350, rarity: 'rare' },

  // Checkmate animations
  { id: 'mate-classic', type: 'mate', name: 'Classic Drop', price: 0, rarity: 'common' },
  { id: 'mate-explosion', type: 'mate', name: 'Explosion', price: 300, rarity: 'rare' },
  { id: 'mate-crown', type: 'mate', name: 'Crown Fall', price: 500, rarity: 'epic' },
  { id: 'mate-glitch', type: 'mate', name: 'Glitch', price: 650, rarity: 'epic' },
];

export const COSMETIC_MAP = Object.fromEntries(COSMETICS.map((c) => [c.id, c]));

export const DEFAULT_EQUIPPED = {
  board: 'board-dark',
  pieces: 'pieces-modern',
  sound: 'sound-classic',
  avatar: 'avatar-knight',
  background: 'bg-default',
  cursor: 'cursor-default',
  mate: 'mate-classic',
};

export const DEFAULT_OWNED = [
  'board-wood', 'board-dark', 'pieces-classic', 'pieces-modern', 'sound-classic',
  'avatar-knight', 'avatar-queen', 'bg-default', 'cursor-default', 'mate-classic',
];
