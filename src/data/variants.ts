export const SOLANA_LOGO_URL = '/src/assets/images/solana_logo.png';

export interface HolidayVariant {
  id: 'santa' | 'vault' | 'reindeer';
  bg: string;
  bgName: string;
  name: string;
  spec: string;
  prizeSol: string;
  prizeNumericSol: number;
  winnersCount: number;
  physicalGiftBoxes: number;
  physicalGift: string;
  bundleItems: string[];
  mainImage: string;
  mainAlt: string;
  sidekickImage: string;
  sidekickAlt: string;
  sidekickTint?: 'none' | 'emerald';
  mainHeightDesktop: number;
  mainHeightPortrait: number;
  sidekickHeightDesktop: number;
  sidekickHeightPortrait: number;
}

export const HOLIDAY_VARIANTS: HolidayVariant[] = [
  {
    id: 'santa',
    bg: '#A62432',
    bgName: 'Holly Crimson',
    name: 'Santa Claus',
    spec: '250 SOL Prize + 25 Golden Gift Boxes + 1 of 10',
    prizeSol: '250 SOL',
    prizeNumericSol: 250,
    winnersCount: 10,
    physicalGiftBoxes: 25,
    physicalGift: 'Numbered Santa Vinyl + Gold Gift Box',
    bundleItems: [
      '250 SOL sent straight to picked Solana wallet',
      'Limited-edition glossy Santa vinyl figure',
      'Foil-sealed Champagne Gold Mystery Gift Box',
    ],
    mainImage: '/src/assets/images/santa_main_1796169380582.jpg',
    mainAlt: 'Glossy vinyl Santa Claus collectible standing on a snowy pedestal holding a gold gift',
    sidekickImage: '/src/assets/images/goldgift_sidekick_3_1796169386564.jpg',
    sidekickAlt: 'Champagne-gold Christmas gift box sidekick with crimson satin ribbon bow',
    sidekickTint: 'none',
    mainHeightDesktop: 550,
    mainHeightPortrait: 298,
    sidekickHeightDesktop: 265,
    sidekickHeightPortrait: 148,
  },
  {
    id: 'vault',
    bg: '#1C5C42',
    bgName: 'Evergreen Pine',
    name: 'Gift Vault',
    spec: '150 SOL Prize + 50 Holiday Crates + 1 of 15',
    prizeSol: '150 SOL',
    prizeNumericSol: 150,
    winnersCount: 15,
    physicalGiftBoxes: 50,
    physicalGift: '3-Tier Collector Gift Tower + Hardware Wallet',
    bundleItems: [
      '150 SOL sent straight to picked Solana wallet',
      '3-Tier luxury stacked Holiday Gift Crate',
      'Custom engraved Solana cold-storage hardware wallet',
    ],
    mainImage: '/src/assets/images/giftvault_main_1796169383867.jpg',
    mainAlt: 'Three stacked luxury Christmas gift boxes with satin bows and jingle bells on a cream base',
    sidekickImage: '/src/assets/images/giftbox_sidekick_1_1796169381832.jpg',
    sidekickAlt: 'Crimson-red Christmas gift box sidekick with champagne-gold bow',
    sidekickTint: 'none',
    mainHeightDesktop: 545,
    mainHeightPortrait: 294,
    sidekickHeightDesktop: 265,
    sidekickHeightPortrait: 148,
  },
  {
    id: 'reindeer',
    bg: '#1D3E63',
    bgName: 'Starlight Winter',
    name: 'Frosty Reindeer',
    spec: '75 SOL Prize + 100 Sleigh Boxes + 1 of 20',
    prizeSol: '75 SOL',
    prizeNumericSol: 75,
    winnersCount: 20,
    physicalGiftBoxes: 100,
    physicalGift: 'Frosty Reindeer Vinyl + Solana Winter Box',
    bundleItems: [
      '75 SOL sent straight to picked Solana wallet',
      'Sculpted Frosty Reindeer collector figure',
      'Solana Winter Sleigh hoodie & enamel pin pack',
    ],
    mainImage: '/src/assets/images/reindeer_main_1796169385514.jpg',
    mainAlt: 'Glossy vinyl caramel holiday reindeer with antlers, knit scarf, and Santa hat on a snow base',
    sidekickImage: '/src/assets/images/giftbox_sidekick_1_1796169381832.jpg',
    sidekickAlt: 'Evergreen pine Christmas gift box sidekick with champagne-gold bow',
    sidekickTint: 'emerald',
    mainHeightDesktop: 552,
    mainHeightPortrait: 300,
    sidekickHeightDesktop: 265,
    sidekickHeightPortrait: 148,
  },
];

export interface CommunityEntrantPfp {
  id: string;
  handle: string;
  walletShort: string;
  avatar: string;
  dropName: string;
  prizeSol: string;
  referrals: number;
  timeAgo: string;
}

export const COMMUNITY_PFPS: CommunityEntrantPfp[] = [
  {
    id: 'c1',
    handle: '@pengu_sol',
    walletShort: '8mKp…4Vx2',
    avatar: '/src/assets/images/pfp_collector_1_1796170875073.jpg',
    dropName: 'Santa Claus',
    prizeSol: '250 SOL',
    referrals: 4,
    timeAgo: '3m ago',
  },
  {
    id: 'c2',
    handle: '@frostbear',
    walletShort: '3rTn…9ZqL',
    avatar: '/src/assets/images/pfp_collector_2_1796170873919.jpg',
    dropName: 'Gift Vault',
    prizeSol: '150 SOL',
    referrals: 2,
    timeAgo: '11m ago',
  },
  {
    id: 'c3',
    handle: '@ginger_dao',
    walletShort: '6vHw…2MpA',
    avatar: '/src/assets/images/pfp_collector_3_1796170875036.jpg',
    dropName: 'Santa Claus',
    prizeSol: '250 SOL',
    referrals: 7,
    timeAgo: '19m ago',
  },
  {
    id: 'c4',
    handle: '@snowcap.sol',
    walletShort: '9cYb…5KeR',
    avatar: '/src/assets/images/pfp_collector_4_1796170876477.jpg',
    dropName: 'Frosty Reindeer',
    prizeSol: '75 SOL',
    referrals: 1,
    timeAgo: '28m ago',
  },
  {
    id: 'c5',
    handle: '@northfox',
    walletShort: '4jDx…8WnU',
    avatar: '/src/assets/images/pfp_collector_5_1796170877945.jpg',
    dropName: 'Gift Vault',
    prizeSol: '150 SOL',
    referrals: 5,
    timeAgo: '42m ago',
  },
];

export const HERO_DESCRIPTION =
  'Festive holiday drops sponsored by Solana. Pick your favourite Christmas prize box, add your Solana wallet address, and refer friends for bonus draw tickets.';

export const DRAW_SCHEDULE = {
  drawDateLabel: 'December 25, 2026 · 18:00 UTC',
  drawTimestampMs: Date.UTC(2026, 11, 25, 18, 0, 0),
  totalWinners: 45,
  totalPhysicalGiftBoxes: 175,
  totalPoolSol: 6250,
  referralBonusTickets: 3,
  sponsorName: 'Solana Holiday Fund',
  network: 'Solana Mainnet-Beta',
};

export const FAQ_ITEMS = [
  {
    q: 'Do I need to connect my wallet or sign a transaction?',
    a: 'No. You only paste your public Solana wallet address (Phantom, Solflare, or Backpack). SolSanta will never ask you to connect a wallet, approve a transaction, or share a seed phrase.',
  },
  {
    q: 'How are winners picked and paid?',
    a: 'All valid ticket IDs enter the weighted holiday draw pool. On each scheduled wave date, picked wallets receive their SOL reward directly on Solana Mainnet-Beta and an email to claim their physical vinyl gift box.',
  },
  {
    q: 'How do referral codes boost my odds?',
    a: 'Enter a friend’s code or an official SolSanta partner code when registering to unlock +3 bonus draw tickets immediately. Every friend who enters using your personal invite link also adds +3 bonus tickets to your draw weight.',
  },
  {
    q: 'Can I enter more than one Christmas prize box?',
    a: 'Yes. Each Solana wallet can submit one free entry into Santa Claus (250 SOL), one into Gift Vault (150 SOL), and one into Frosty Reindeer (75 SOL).',
  },
];

export const RECENT_DRAW_ANNOUNCEMENTS = [
  {
    wave: 'Wave 01 · Early Snow Drop',
    date: 'Dec 10, 2026',
    status: 'Scheduled',
    prizes: '20 Frosty Reindeer Winners (75 SOL each) + 100 Sleigh Boxes',
    poolSol: '1,500 SOL',
  },
  {
    wave: 'Wave 02 · Solstice Gift Vault',
    date: 'Dec 18, 2026',
    status: 'Scheduled',
    prizes: '15 Gift Vault Winners (150 SOL each) + 50 Holiday Crates',
    poolSol: '2,250 SOL',
  },
  {
    wave: 'Wave 03 · Christmas Grand Finale',
    date: 'Dec 25, 2026',
    status: 'Grand Draw',
    prizes: '10 Santa Claus Winners (250 SOL each) + 25 Golden Gift Boxes',
    poolSol: '2,500 SOL',
  },
];
