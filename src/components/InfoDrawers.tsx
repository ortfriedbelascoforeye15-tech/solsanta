import { useState, useEffect, type FormEvent } from 'react';
import {
  X,
  Ticket,
  Copy,
  Check,
  Gift,
  Calendar,
  ShieldCheck,
  Users,
  Share2,
  ArrowUpRight,
  Search,
  ChevronDown,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  HOLIDAY_VARIANTS,
  COMMUNITY_PFPS,
  DRAW_SCHEDULE,
  RECENT_DRAW_ANNOUNCEMENTS,
  FAQ_ITEMS,
  SOLANA_LOGO_URL,
  type HolidayVariant,
} from '../data/variants';
import {
  findEntriesByWallet,
  shortenWallet,
  computeTotalTicketWeight,
  buildReferralShareUrl,
  type GiveawayEntry,
  type ReferralProfile,
} from '../utils/giveawayLogic';

export type DrawerType = 'entries' | 'prizes' | 'winners' | 'howItWorks' | 'rules' | null;

interface InfoDrawersProps {
  activeDrawer: DrawerType;
  entries: GiveawayEntry[];
  referralProfile: ReferralProfile;
  totalLiveEntrants: number;
  nowMs: number;
  cutoutThumbnails: Record<HolidayVariant['id'], string | undefined>;
  onRecordReferralInvite: () => void;
  onClose: () => void;
  onSelectPrizeAndEnter: (variantId: HolidayVariant['id']) => void;
}

function getCountdownParts(targetMs: number, nowMs: number) {
  const diff = Math.max(0, targetMs - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
  };
}

export function InfoDrawers({
  activeDrawer,
  entries,
  referralProfile,
  totalLiveEntrants,
  nowMs,
  cutoutThumbnails,
  onRecordReferralInvite,
  onClose,
  onSelectPrizeAndEnter,
}: InfoDrawersProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lookupQuery, setLookupQuery] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    if (!activeDrawer) return;
    setLookupQuery('');
    setHasSearched(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer, onClose]);

  if (!activeDrawer) return null;

  const shareUrl = buildReferralShareUrl(referralProfile.myCode);
  const totalWeight = computeTotalTicketWeight(entries, referralProfile.referredFriends);
  const matchedEntries = hasSearched ? findEntriesByWallet(entries, lookupQuery) : [];
  const countdown = getCountdownParts(DRAW_SCHEDULE.drawTimestampMs, nowMs);

  const handleCopy = (text: string, key: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleShareOnX = () => {
    const text = encodeURIComponent(
      `Just entered the SolSanta Christmas Giveaway sponsored by Solana (6,250 SOL + 175 collectible gift boxes)! Use my referral link for +3 bonus draw tickets:`
    );
    const url = encodeURIComponent(shareUrl);
    window.open(
      `https://twitter.com/intent/tweet?text=${text}&url=${url}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    setHasSearched(true);
  };

  const modalThemes: Record<
    Exclude<DrawerType, null>,
    {
      width: string;
      accent: string;
      surface: string;
      kicker: string;
      title: string;
      subtitle: string;
    }
  > = {
    prizes: {
      width: 'max-w-4xl',
      accent: '#A62432',
      surface: 'from-[#1D0A10] to-[#12060A]',
      kicker: 'Holiday Collection · Sponsored by Solana',
      title: 'CHRISTMAS PRIZE VAULT',
      subtitle: `${DRAW_SCHEDULE.totalPoolSol.toLocaleString()} SOL total prize pool across ${DRAW_SCHEDULE.totalWinners} picked wallets and ${DRAW_SCHEDULE.totalPhysicalGiftBoxes} numbered physical vinyl gift boxes.`,
    },
    winners: {
      width: 'max-w-2xl',
      accent: '#1D3E63',
      surface: 'from-[#0E1929] to-[#09111C]',
      kicker: 'Solana Mainnet-Beta · Live Draw',
      title: 'WINNERS & DRAW WAVES',
      subtitle: `${totalLiveEntrants.toLocaleString()}+ verified Solana wallets entered across all three festive holiday drops.`,
    },
    howItWorks: {
      width: 'max-w-2xl',
      accent: '#1C5C42',
      surface: 'from-[#0C1D16] to-[#08130E]',
      kicker: '3 Simple Steps · Zero Wallet Signing',
      title: 'HOW SOLSANTA WORKS',
      subtitle: 'Pick your holiday gift box, submit your public Solana address, and multiply your odds with referrals.',
    },
    rules: {
      width: 'max-w-2xl',
      accent: '#1C5C42',
      surface: 'from-[#160B10] to-[#0F070B]',
      kicker: 'Official Giveaway Terms',
      title: 'RULES & ELIGIBILITY',
      subtitle: `Transparent, free-to-enter holiday giveaway concluding ${DRAW_SCHEDULE.drawDateLabel}.`,
    },
    entries: {
      width: 'max-w-2xl',
      accent: '#A62432',
      surface: 'from-[#1B0A10] to-[#11060A]',
      kicker: 'Collector Pass & Referral Rewards',
      title: 'MY ENTRIES & REFERRALS',
      subtitle: `Track your registered tickets and earn +${DRAW_SCHEDULE.referralBonusTickets} bonus draw tickets for every friend who enters.`,
    },
  };

  const theme = modalThemes[activeDrawer];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#0A0407]/78 backdrop-blur-xl"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-drawer-title"
        className={`modal-animate velvet-scroll w-full ${theme.width} max-h-[91vh] overflow-y-auto rounded-[30px] bg-gradient-to-b ${theme.surface} text-[#FAF5EE] shadow-[0_32px_90px_rgba(0,0,0,0.68)] border border-white/14`}
      >
        {/* Bespoke Velvet & Gold Editorial Header */}
        <div className="relative px-6 sm:px-8 pt-6 sm:pt-7 pb-5 border-b border-white/10 overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none opacity-45"
            style={{
              background: `radial-gradient(80% 140% at 90% 0%, ${theme.accent}, transparent 68%)`,
            }}
          />
          <div className="relative flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#F3D082]">
                <img
                  src={SOLANA_LOGO_URL}
                  alt="Solana"
                  className="w-4 h-4 rounded-full object-cover ring-1 ring-white/25"
                />
                <span>{theme.kicker}</span>
              </div>
              <h2
                id="info-drawer-title"
                className="mt-2 font-display-condensed text-3xl sm:text-[42px] text-white tracking-tight"
              >
                {theme.title}
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-white/75 max-w-xl leading-relaxed">
                {theme.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/18 text-white transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8">
          {/* ===================== 1. PRIZES MODAL ===================== */}
          {activeDrawer === 'prizes' && (
            <div className="space-y-6">
              <div className="grid grid-cols-3 gap-4 pb-5 border-b border-white/10">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-white/55">
                    Total SOL Pool
                  </p>
                  <p className="mt-1 font-display-condensed text-2xl sm:text-3xl text-[#F3D082] tabular-nums">
                    {DRAW_SCHEDULE.totalPoolSol.toLocaleString()} SOL
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-white/55">
                    Physical Gift Boxes
                  </p>
                  <p className="mt-1 font-display-condensed text-2xl sm:text-3xl text-white tabular-nums">
                    {DRAW_SCHEDULE.totalPhysicalGiftBoxes} BOXES
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-white/55">
                    Picked SOL Winners
                  </p>
                  <p className="mt-1 font-display-condensed text-2xl sm:text-3xl text-[#6EE7B7] tabular-nums">
                    {DRAW_SCHEDULE.totalWinners} WALLETS
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {HOLIDAY_VARIANTS.map((v, idx) => {
                  const thumb = cutoutThumbnails[v.id];
                  const tierPool = v.prizeNumericSol * v.winnersCount;
                  return (
                    <div
                      key={v.id}
                      className="rounded-3xl bg-white/[0.04] border border-white/12 overflow-hidden flex flex-col justify-between transition-transform duration-300 hover:-translate-y-0.5"
                    >
                      <div
                        className="relative h-48 p-4 flex flex-col items-center justify-end overflow-hidden"
                        style={{ backgroundColor: v.bg }}
                      >
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background:
                              'radial-gradient(90% 80% at 50% 35%, rgba(255,244,225,0.24), transparent 65%)',
                          }}
                        />
                        <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between text-[11px] font-medium text-white/85">
                          <span className="tabular-nums">0{idx + 1} · {v.bgName}</span>
                          <span className="tabular-nums">{v.winnersCount} winners</span>
                        </div>
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={v.name}
                            className="relative z-10 h-32 w-auto object-contain drop-shadow-[0_14px_18px_rgba(16,4,10,0.4)]"
                          />
                        ) : (
                          <Gift className="w-12 h-12 text-white/85 my-auto" />
                        )}
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="text-lg font-semibold text-white">
                              {v.name}
                            </h3>
                            <span className="font-display-condensed text-2xl text-[#F3D082] tabular-nums">
                              {v.prizeSol}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-white/58 tabular-nums">
                            {tierPool.toLocaleString()} SOL tier pool · {v.physicalGiftBoxes} boxes
                          </p>

                          <ul className="mt-4 space-y-2 border-t border-white/10 pt-3.5">
                            {v.bundleItems.map((line) => (
                              <li
                                key={line}
                                className="text-xs text-white/80 flex items-start gap-2 leading-snug"
                              >
                                <span
                                  className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: '#F3D082' }}
                                />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectPrizeAndEnter(v.id)}
                          className="mt-5 w-full py-2.5 px-4 rounded-full text-xs font-semibold text-[#230B12] bg-white hover:bg-[#FFF5E8] inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          Enter {v.prizeSol} Drop
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===================== 2. WINNERS & DRAW WAVES MODAL ===================== */}
          {activeDrawer === 'winners' && (
            <div className="space-y-6">
              <div className="rounded-3xl bg-white/[0.04] border border-white/12 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-[#F3D082]">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Christmas Grand Finale Countdown</span>
                  </div>
                  <span className="text-xs text-white/60">
                    {DRAW_SCHEDULE.drawDateLabel}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
                  {[
                    { label: 'Days', value: countdown.days },
                    { label: 'Hours', value: countdown.hours },
                    { label: 'Minutes', value: countdown.mins },
                    { label: 'Seconds', value: countdown.secs },
                  ].map((unit) => (
                    <div
                      key={unit.label}
                      className="rounded-2xl bg-black/28 border border-white/10 py-3.5 px-2 text-center"
                    >
                      <div className="font-display-condensed text-3xl sm:text-4xl text-white tabular-nums">
                        {unit.value}
                      </div>
                      <div className="mt-1 text-[11px] text-white/55">
                        {unit.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-white">
                    Official Holiday Draw Waves
                  </h3>
                  <span className="text-xs text-white/55">
                    {DRAW_SCHEDULE.network}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {RECENT_DRAW_ANNOUNCEMENTS.map((item) => (
                    <div
                      key={item.wave}
                      className="rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-medium text-white">{item.wave}</p>
                        <p className="mt-0.5 text-xs text-white/65">{item.prizes}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-display-condensed text-xl text-[#F3D082] tabular-nums">
                          {item.poolSol}
                        </p>
                        <p className="text-[11px] text-white/55">{item.date}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-white">
                    Recent Verified Entrants
                  </h3>
                  <span className="text-xs text-[#6EE7B7] font-medium tabular-nums">
                    {totalLiveEntrants.toLocaleString()}+ wallets
                  </span>
                </div>
                <div className="divide-y divide-white/8 rounded-2xl bg-white/[0.04] border border-white/10 overflow-hidden">
                  {COMMUNITY_PFPS.map((member) => (
                    <div
                      key={member.id}
                      className="px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={member.avatar}
                          alt={member.handle}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover ring-2 ring-white/20 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {member.handle}{' '}
                            <span className="font-mono font-normal text-white/55">
                              ({member.walletShort})
                            </span>
                          </p>
                          <p className="text-[11px] text-white/65 truncate">
                            {member.dropName} · {member.prizeSol} · +{member.referrals * DRAW_SCHEDULE.referralBonusTickets} referral tickets
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] text-white/48 shrink-0">
                        {member.timeAgo}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ===================== 3. HOW IT WORKS MODAL ===================== */}
          {activeDrawer === 'howItWorks' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {[
                  {
                    step: '01',
                    icon: Gift,
                    title: 'Pick Your Box',
                    body: 'Browse Santa Claus (250 SOL), Gift Vault (150 SOL), or Frosty Reindeer (75 SOL).',
                  },
                  {
                    step: '02',
                    icon: Wallet,
                    title: 'Add Solana Address',
                    body: 'Paste your public Base58 wallet address. Zero wallet connection or gas fees.',
                  },
                  {
                    step: '03',
                    icon: Sparkles,
                    title: 'Refer & Win SOL',
                    body: `Invite friends for +${DRAW_SCHEDULE.referralBonusTickets} bonus tickets each. Picked wallets receive direct SOL.`,
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.step}
                      className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-display-condensed text-2xl text-[#F3D082]">
                          {card.step}
                        </span>
                        <Icon className="w-4 h-4 text-white/75" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          {card.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-white/68">
                          {card.body}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-white mb-3">
                  Frequently Asked Questions
                </h3>
                <div className="divide-y divide-white/10 rounded-2xl bg-white/[0.04] border border-white/10 overflow-hidden">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={item.q}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                        >
                          <span className="text-xs sm:text-sm font-medium text-white">
                            {item.q}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-white/60 shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <p className="px-4 pb-4 text-xs leading-relaxed text-white/70">
                            {item.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="text-xs text-white/65">
                  Ready to claim your free holiday draw ticket?
                </span>
                <button
                  type="button"
                  onClick={() => onSelectPrizeAndEnter('santa')}
                  className="px-6 py-2.5 rounded-full text-xs font-semibold text-[#230B12] bg-white hover:bg-[#FFF5E8] transition-colors"
                >
                  Enter 250 SOL Santa Drop
                </button>
              </div>
            </div>
          )}

          {/* ===================== 4. RULES MODAL ===================== */}
          {activeDrawer === 'rules' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-[#1C5C42]/28 border border-[#6EE7B7]/25 p-4 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#6EE7B7] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    Zero Wallet Signing Guarantee
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-white/75">
                    SolSanta only accepts your public Base58 Solana address to send SOL rewards if picked. We will never ask you to connect a wallet, sign a transaction, or enter a recovery phrase.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-white/10">
                {[
                  {
                    num: '01',
                    title: 'Free Entry & Multi-Drop Eligibility',
                    desc: 'No purchase or mint is required. Each unique Solana public address may submit one free entry per Christmas prize box (Santa Claus 250 SOL, Gift Vault 150 SOL, and Frosty Reindeer 75 SOL).',
                  },
                  {
                    num: '02',
                    title: 'Valid Solana Mainnet Address',
                    desc: 'Entrants must supply an active 32–44 character Base58 Solana address (Phantom, Solflare, Backpack, or hardware wallet). Ethereum 0x addresses and exchange deposit addresses without memos are ineligible.',
                  },
                  {
                    num: '03',
                    title: `Referral Bonus (+${DRAW_SCHEDULE.referralBonusTickets} Tickets)`,
                    desc: `Applying an official SolSanta partner code or a friend’s referral code grants +${DRAW_SCHEDULE.referralBonusTickets} bonus draw tickets. Sharing your own referral link awards +${DRAW_SCHEDULE.referralBonusTickets} additional tickets per valid friend who enters. Self-referrals are blocked.`,
                  },
                  {
                    num: '04',
                    title: 'Draw Schedule & Direct SOL Payout',
                    desc: `Draws take place across three scheduled holiday waves concluding ${DRAW_SCHEDULE.drawDateLabel}. Picked winners receive their SOL reward directly on ${DRAW_SCHEDULE.network}.`,
                  },
                  {
                    num: '05',
                    title: 'Physical Vinyl Gift Box Fulfillment',
                    desc: `In addition to SOL payouts, ${DRAW_SCHEDULE.totalPhysicalGiftBoxes} physical collector gift boxes ship worldwide at no cost. Winners are contacted via their registered email address to confirm shipping details.`,
                  },
                  {
                    num: '06',
                    title: 'Anti-Sybil & Fair Play Policy',
                    desc: 'Duplicate wallet entries within the same drop are automatically rejected. Automated bot submissions or fraudulent referral loops may be disqualified prior to draw execution.',
                  },
                ].map((clause) => (
                  <div key={clause.num} className="py-3.5 flex items-start gap-4">
                    <span className="font-display-condensed text-xl text-[#F3D082] tabular-nums pt-0.5 shrink-0">
                      {clause.num}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        {clause.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-white/68">
                        {clause.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => onSelectPrizeAndEnter('santa')}
                  className="px-6 py-2.5 rounded-full text-xs font-semibold text-[#230B12] bg-white hover:bg-[#FFF5E8] transition-colors"
                >
                  Agree & Enter Giveaway
                </button>
              </div>
            </div>
          )}

          {/* ===================== 5. MY ENTRIES & REFERRALS MODAL ===================== */}
          {activeDrawer === 'entries' && (
            <div className="space-y-6">
              <div className="relative rounded-3xl bg-gradient-to-br from-[#A62432]/40 via-white/[0.06] to-[#1C5C42]/35 border border-[#F3D082]/30 p-5 sm:p-6 overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F3D082]">
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Personal Referral Pass · +{DRAW_SCHEDULE.referralBonusTickets} Tickets / Friend</span>
                    </div>
                    <p className="mt-1.5 text-xs text-white/78 max-w-md">
                      Share your personal invite link. Every friend who enters with your code boosts your draw odds by +{DRAW_SCHEDULE.referralBonusTickets} weighted tickets.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-wider text-white/55">
                      Total Draw Weight
                    </p>
                    <p
                      className="font-display-condensed text-3xl text-white tabular-nums mt-0.5"
                      data-testid="total-ticket-weight"
                    >
                      {totalWeight} {totalWeight === 1 ? 'TICKET' : 'TICKETS'}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 rounded-xl bg-black/35 border border-white/14 px-3.5 py-2.5 text-xs font-mono text-white/90 truncate">
                    {shareUrl}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(shareUrl, 'ref-link')}
                    className="px-4 py-2.5 rounded-xl bg-white text-[#230B12] hover:bg-[#FFF5E8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                  >
                    {copiedKey === 'ref-link' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Link
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleShareOnX}
                    className="px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                  >
                    Share on X
                  </button>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-white/75 pt-3 border-t border-white/12">
                  <div className="flex items-center gap-3 tabular-nums">
                    <span>
                      Code:{' '}
                      <strong className="font-mono text-[#F3D082]">
                        {referralProfile.myCode}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span data-testid="referred-friends-count">
                      Friends invited:{' '}
                      <strong className="text-white">
                        {referralProfile.referredFriends}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onRecordReferralInvite}
                    className="text-xs font-medium text-[#6EE7B7] hover:underline inline-flex items-center gap-1"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Record Friend Invite (+{DRAW_SCHEDULE.referralBonusTickets})
                  </button>
                </div>
              </div>

              {entries.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-white/18 bg-white/[0.02] p-7 text-center">
                  <Ticket className="w-9 h-9 mx-auto text-[#F3D082]/80 mb-2.5" />
                  <p className="text-sm font-semibold text-white">
                    No holiday tickets registered yet
                  </p>
                  <p className="mt-1 text-xs text-white/62 max-w-sm mx-auto">
                    Pick a Christmas prize box and submit your Solana wallet address for a free chance to win up to 250 SOL.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectPrizeAndEnter('santa')}
                    className="mt-4 px-6 py-2.5 rounded-full text-xs font-semibold text-[#230B12] bg-white hover:bg-[#FFF5E8] transition-colors"
                  >
                    Enter 250 SOL Santa Drop
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white">
                      Your Registered Tickets ({entries.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => onSelectPrizeAndEnter('vault')}
                      className="text-xs font-medium text-[#F3D082] hover:underline"
                    >
                      + Enter another drop
                    </button>
                  </div>

                  <ul className="space-y-2.5">
                    {entries.map((entry) => {
                      const variantColor =
                        HOLIDAY_VARIANTS.find((v) => v.id === entry.variantId)?.bg ??
                        '#A62432';
                      return (
                        <li
                          key={entry.ticketId}
                          className="rounded-2xl bg-white/[0.05] border border-white/12 p-4 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className="w-1.5 h-11 rounded-full shrink-0"
                              style={{ backgroundColor: variantColor }}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-white">
                                  {entry.variantName}
                                </span>
                                <span className="text-xs font-semibold text-[#F3D082] tabular-nums">
                                  {entry.prizeSol}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs font-mono text-white/62 truncate">
                                {shortenWallet(entry.solanaAddress)} ({entry.displayName})
                                {entry.referredBy
                                  ? ` · Ref ${entry.referredBy} (+${entry.bonusEntries})`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-xs font-mono font-semibold text-[#6EE7B7] tabular-nums">
                              {entry.ticketId}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopy(entry.ticketId, entry.ticketId)}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-white/70 hover:text-white"
                            >
                              {copiedKey === entry.ticketId ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  Copy ID
                                </>
                              )}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="pt-4 border-t border-white/10">
                <form onSubmit={handleLookup} className="flex gap-2">
                  <label htmlFor="entry-lookup-input" className="sr-only">
                    Verify wallet address or ticket ID
                  </label>
                  <input
                    id="entry-lookup-input"
                    type="text"
                    value={lookupQuery}
                    onChange={(e) => {
                      setLookupQuery(e.target.value);
                      setHasSearched(false);
                    }}
                    placeholder="Verify a Solana wallet or Ticket ID..."
                    className="flex-1 rounded-xl px-3.5 py-2.5 text-xs font-mono bg-white/[0.06] text-white placeholder:text-white/38 border border-white/14 focus:border-[#F3D082]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Verify
                  </button>
                </form>
                {hasSearched && (
                  <p className="mt-2 text-xs text-white/72">
                    {matchedEntries.length > 0
                      ? `Verified: ${matchedEntries.length} active ${
                          matchedEntries.length === 1 ? 'ticket' : 'tickets'
                        } found (${matchedEntries.map((m) => m.ticketId).join(', ')}).`
                      : 'No tickets matched that Solana wallet or ticket ID on this device.'}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
