import { useState, useEffect, useRef, type FormEvent } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Wallet,
  Gift,
  Users,
  Ticket,
  ShieldCheck,
} from 'lucide-react';
import {
  HOLIDAY_VARIANTS,
  COMMUNITY_PFPS,
  DRAW_SCHEDULE,
  SOLANA_LOGO_URL,
  type HolidayVariant,
} from '../data/variants';
import {
  isValidSolanaAddress,
  isOfficialReferralCode,
  validateGiveawayForm,
  hasValidationErrors,
  normalizeReferralCode,
  type GiveawayEntry,
  type ValidationErrors,
} from '../utils/giveawayLogic';

interface GiveawayModalProps {
  open: boolean;
  initialVariant: HolidayVariant;
  boxSlots: number;
  existingEntries: GiveawayEntry[];
  totalLiveEntrants: number;
  myReferralCode: string;
  incomingReferralCode: string | null;
  cutoutThumbnails: Record<HolidayVariant['id'], string | undefined>;
  onClose: () => void;
  onSubmitSuccess: (payload: {
    displayName: string;
    email: string;
    solanaAddress: string;
    xHandle: string;
    referralCode: string;
    variant: HolidayVariant;
    boxSlots: number;
    honeypot: string;
    dwellMs: number;
  }) => void;
}

export function GiveawayModal({
  open,
  initialVariant,
  boxSlots,
  existingEntries,
  totalLiveEntrants,
  myReferralCode,
  incomingReferralCode,
  cutoutThumbnails,
  onClose,
  onSubmitSuccess,
}: GiveawayModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<HolidayVariant['id']>(
    initialVariant.id
  );
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [solanaAddress, setSolanaAddress] = useState('');
  const [xHandle, setXHandle] = useState('');
  const [referralCode, setReferralCode] = useState(incomingReferralCode ?? '');
  const [agreedToRules, setAgreedToRules] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [touchedWallet, setTouchedWallet] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const openedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (open) {
      openedAtRef.current = Date.now();
      setHoneypot('');
      setSelectedVariantId(initialVariant.id);
      if (incomingReferralCode && !referralCode) {
        setReferralCode(incomingReferralCode);
      }
      setErrors({});
      const t = window.setTimeout(() => nameInputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [open, initialVariant.id, incomingReferralCode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeVariant =
    HOLIDAY_VARIANTS.find((v) => v.id === selectedVariantId) ?? initialVariant;

  const walletTrimmed = solanaAddress.trim();
  const walletIsValid = walletTrimmed.length > 0 && isValidSolanaAddress(walletTrimmed);
  const normalizedRef = normalizeReferralCode(referralCode);
  const refUnlocked =
    normalizedRef.length >= 4 && normalizedRef !== normalizeReferralCode(myReferralCode);
  const isOfficialRef = refUnlocked && isOfficialReferralCode(normalizedRef);
  const thumbSrc = cutoutThumbnails[activeVariant.id];
  const ticketWeight =
    boxSlots + (refUnlocked ? DRAW_SCHEDULE.referralBonusTickets : 0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateGiveawayForm(
      {
        displayName,
        email,
        solanaAddress,
        xHandle,
        referralCode,
        myOwnReferralCode: myReferralCode,
        variantId: activeVariant.id,
        boxSlots,
        agreedToRules,
      },
      existingEntries
    );

    if (hasValidationErrors(validation)) {
      setErrors(validation);
      setTouchedWallet(true);
      return;
    }

    onSubmitSuccess({
      displayName: displayName.trim(),
      email: email.trim(),
      solanaAddress: walletTrimmed,
      xHandle: xHandle.trim(),
      referralCode: normalizedRef,
      variant: activeVariant,
      boxSlots,
      honeypot,
      dwellMs: Date.now() - openedAtRef.current,
    });

    setDisplayName('');
    setEmail('');
    setSolanaAddress('');
    setXHandle('');
    setAgreedToRules(false);
    setErrors({});
    setTouchedWallet(false);
  };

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
        aria-labelledby="giveaway-modal-title"
        className="modal-animate velvet-scroll w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-[30px] bg-[#15090D] text-[#FAF5EE] shadow-[0_32px_90px_rgba(0,0,0,0.65)] border border-white/14 grid grid-cols-1 lg:grid-cols-12 overflow-hidden"
      >
        {/* LEFT COLUMN: Festive Collector Stage */}
        <div
          className="relative lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between overflow-hidden transition-colors duration-500"
          style={{ backgroundColor: activeVariant.bg }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(100% 80% at 50% 38%, rgba(255,244,225,0.22), transparent 64%), linear-gradient(180deg, rgba(0,0,0,0.06) 0%, rgba(16,4,10,0.42) 100%)',
            }}
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-black/22 border border-white/18 pl-1.5 pr-3.5 py-1 backdrop-blur-md">
                <img
                  src={SOLANA_LOGO_URL}
                  alt="Solana"
                  className="w-5 h-5 rounded-full object-cover"
                />
                <span className="text-xs font-medium text-white/95">
                  Sponsored by Solana
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close giveaway form"
                className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center bg-black/25 hover:bg-black/40 text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drop Figure Showcase */}
            <div className="mt-5 relative flex flex-col items-center justify-center py-2">
              <span
                aria-hidden="true"
                className="font-display-condensed text-[72px] sm:text-[84px] text-white/18 select-none leading-none tracking-tight"
              >
                {activeVariant.prizeSol}
              </span>
              {thumbSrc ? (
                <img
                  src={thumbSrc}
                  alt={activeVariant.name}
                  className="-mt-12 relative z-10 h-36 sm:h-44 w-auto object-contain drop-shadow-[0_18px_24px_rgba(20,4,10,0.42)]"
                />
              ) : (
                <Gift className="w-16 h-16 text-white/85 my-6" />
              )}
              <div
                aria-hidden="true"
                className="w-36 h-4 -mt-2 rounded-full"
                style={{
                  background:
                    'radial-gradient(closest-side, rgba(16,4,10,0.42), transparent)',
                }}
              />
            </div>

            {/* Active Drop Details */}
            <div className="mt-3 text-center">
              <h3 className="text-2xl font-semibold tracking-tight text-white">
                {activeVariant.name}
              </h3>
              <p className="mt-1 text-xs text-white/85">
                {activeVariant.physicalGift}
              </p>
              <p className="mt-1 text-xs font-medium text-[#F6D78E] tabular-nums">
                {activeVariant.winnersCount} SOL Winners · {activeVariant.physicalGiftBoxes} Physical Boxes
              </p>
            </div>
          </div>

          {/* Bottom of left panel: Drop Switcher + Organic Entrant PFPs */}
          <div className="relative z-10 mt-6 space-y-4">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-black/24 border border-white/12">
              {HOLIDAY_VARIANTS.map((variant) => {
                const selected = variant.id === activeVariant.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(variant.id);
                      if (errors.duplicate) {
                        setErrors((prev) => ({ ...prev, duplicate: undefined }));
                      }
                    }}
                    aria-pressed={selected}
                    className={`rounded-xl px-2 py-2 text-center transition-all ${
                      selected
                        ? 'bg-white text-[#230B12] shadow-sm'
                        : 'text-white/82 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-[11px] font-semibold truncate">
                      {variant.name.split(' ')[0]}
                    </div>
                    <div
                      className={`text-xs font-semibold tabular-nums ${
                        selected ? 'text-[#8C2030]' : 'text-white'
                      }`}
                    >
                      {variant.prizeSol}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/15">
              <div className="flex items-center gap-2.5">
                <div className="flex -space-x-2">
                  {COMMUNITY_PFPS.slice(0, 4).map((member) => (
                    <img
                      key={member.id}
                      src={member.avatar}
                      alt={member.handle}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover ring-2 ring-white/85"
                    />
                  ))}
                </div>
                <span className="text-xs text-white/92 tabular-nums">
                  {totalLiveEntrants.toLocaleString()}+ entered
                </span>
              </div>
              <span className="text-[11px] text-white/78">Free entry</span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Dark Velvet Form */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between bg-gradient-to-b from-[#1A0B10] to-[#12070B]">
          <div>
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/10">
              <div>
                <p className="text-xs font-medium tracking-wide text-[#F3D082]">
                  Official Holiday Draw · {boxSlots} {boxSlots === 1 ? 'Box Slot' : 'Box Slots'}
                </p>
                <h2
                  id="giveaway-modal-title"
                  className="mt-1 font-display-condensed text-3xl sm:text-[36px] text-white uppercase tracking-tight"
                >
                  Claim Your Free Entry
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close giveaway form"
                className="hidden lg:flex w-10 h-10 rounded-full items-center justify-center bg-white/8 hover:bg-white/16 text-white/90 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errors.duplicate && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#E14B5A]/15 border border-[#E14B5A]/35 px-4 py-3 text-xs text-[#FFD6DA]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF8B97]" />
                <span>{errors.duplicate}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {/* Invisible anti-bot honeypot field — humans never interact with it */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '-9999px',
                  width: '1px',
                  height: '1px',
                  overflow: 'hidden',
                }}
              >
                <label htmlFor="giveaway-company-website">Website</label>
                <input
                  id="giveaway-company-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="giveaway-name"
                    className="block text-xs font-medium text-white/80 mb-1.5"
                  >
                    Name or Handle *
                  </label>
                  <input
                    ref={nameInputRef}
                    id="giveaway-name"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    placeholder="Alex Rivera"
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (errors.displayName) {
                        setErrors((prev) => ({ ...prev, displayName: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(errors.displayName)}
                    className={`w-full rounded-xl px-3.5 py-2.5 text-sm bg-white/[0.06] text-white placeholder:text-white/35 border transition-colors ${
                      errors.displayName
                        ? 'border-[#FF6B7A]'
                        : 'border-white/14 focus:border-[#F3D082]'
                    }`}
                  />
                  {errors.displayName && (
                    <p role="alert" className="mt-1 text-xs text-[#FF8B97]">
                      {errors.displayName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="giveaway-email"
                    className="block text-xs font-medium text-white/80 mb-1.5"
                  >
                    Email Address *
                  </label>
                  <input
                    id="giveaway-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="alex@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) {
                        setErrors((prev) => ({ ...prev, email: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(errors.email)}
                    className={`w-full rounded-xl px-3.5 py-2.5 text-sm bg-white/[0.06] text-white placeholder:text-white/35 border transition-colors ${
                      errors.email
                        ? 'border-[#FF6B7A]'
                        : 'border-white/14 focus:border-[#F3D082]'
                    }`}
                  />
                  {errors.email && (
                    <p role="alert" className="mt-1 text-xs text-[#FF8B97]">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              {/* Solana Wallet Field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="giveaway-solana-address"
                    className="text-xs font-medium text-white/80 inline-flex items-center gap-1.5"
                  >
                    <Wallet className="w-3.5 h-3.5 text-[#F3D082]" />
                    Solana Wallet Address *
                  </label>
                  {walletIsValid && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6EE7B7]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Valid Solana wallet
                    </span>
                  )}
                </div>
                <input
                  id="giveaway-solana-address"
                  name="solanaAddress"
                  type="text"
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"
                  value={solanaAddress}
                  onChange={(e) => {
                    setSolanaAddress(e.target.value);
                    if (errors.solanaAddress || errors.duplicate) {
                      setErrors((prev) => ({
                        ...prev,
                        solanaAddress: undefined,
                        duplicate: undefined,
                      }));
                    }
                  }}
                  onBlur={() => setTouchedWallet(true)}
                  aria-invalid={Boolean(errors.solanaAddress)}
                  className={`w-full rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white/[0.06] text-white placeholder:text-white/35 border transition-colors ${
                    errors.solanaAddress
                      ? 'border-[#FF6B7A]'
                      : walletIsValid
                      ? 'border-[#34D399]/70'
                      : 'border-white/14 focus:border-[#F3D082]'
                  }`}
                />
                {errors.solanaAddress ? (
                  <p role="alert" className="mt-1 text-xs text-[#FF8B97]">
                    {errors.solanaAddress}
                  </p>
                ) : touchedWallet && walletTrimmed && !walletIsValid ? (
                  <p className="mt-1 text-xs text-[#FF8B97]">
                    Enter a valid 32–44 character Solana Base58 public address.
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11px] text-white/55 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#6EE7B7] shrink-0" />
                    Public address only — no wallet connect or signature required.
                  </p>
                )}
              </div>

              {/* Referral Code + X Handle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="giveaway-referral-code"
                      className="text-xs font-medium text-white/80 inline-flex items-center gap-1.5"
                    >
                      <Users className="w-3.5 h-3.5 text-[#6EE7B7]" />
                      Referral Code (Optional)
                    </label>
                    {refUnlocked && !errors.referralCode && (
                      <span className="text-[11px] font-medium text-[#6EE7B7]">
                        {isOfficialRef
                          ? `VIP +${DRAW_SCHEDULE.referralBonusTickets} tickets`
                          : `+${DRAW_SCHEDULE.referralBonusTickets} bonus`}
                      </span>
                    )}
                  </div>
                  <input
                    id="giveaway-referral-code"
                    name="referralCode"
                    type="text"
                    placeholder="SANTA-SOL1"
                    value={referralCode}
                    onChange={(e) => {
                      setReferralCode(e.target.value.toUpperCase());
                      if (errors.referralCode) {
                        setErrors((prev) => ({ ...prev, referralCode: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(errors.referralCode)}
                    className={`w-full rounded-xl px-3.5 py-2.5 text-sm font-mono uppercase bg-white/[0.06] text-white placeholder:text-white/35 border transition-colors ${
                      errors.referralCode
                        ? 'border-[#FF6B7A]'
                        : refUnlocked
                        ? 'border-[#34D399]/70'
                        : 'border-white/14 focus:border-[#F3D082]'
                    }`}
                  />
                  {errors.referralCode && (
                    <p role="alert" className="mt-1 text-xs text-[#FF8B97]">
                      {errors.referralCode}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="giveaway-x-handle"
                    className="block text-xs font-medium text-white/80 mb-1.5"
                  >
                    X / Twitter Handle (Optional)
                  </label>
                  <input
                    id="giveaway-x-handle"
                    name="xHandle"
                    type="text"
                    placeholder="@yourhandle"
                    value={xHandle}
                    onChange={(e) => setXHandle(e.target.value)}
                    className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-white/[0.06] text-white placeholder:text-white/35 border border-white/14 focus:border-[#F3D082]"
                  />
                </div>
              </div>

              {/* Personal Referral Note */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 flex items-center gap-2.5">
                <Ticket className="w-4 h-4 text-[#F3D082] shrink-0" />
                <p className="text-xs text-white/75">
                  Share your code{' '}
                  <strong className="font-mono text-white">{myReferralCode}</strong> after
                  entering to earn{' '}
                  <strong className="text-[#F3D082]">
                    +{DRAW_SCHEDULE.referralBonusTickets} bonus tickets
                  </strong>{' '}
                  per friend.
                </p>
              </div>

              {/* Rules Agreement */}
              <div>
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={agreedToRules}
                    onChange={(e) => {
                      setAgreedToRules(e.target.checked);
                      if (errors.agreedToRules) {
                        setErrors((prev) => ({ ...prev, agreedToRules: undefined }));
                      }
                    }}
                    className="mt-0.5 w-4 h-4 rounded accent-[#F3D082] shrink-0"
                  />
                  <span className="text-xs leading-relaxed text-white/72">
                    I confirm this Solana wallet address belongs to me and agree to the official SolSanta Holiday Giveaway rules ({DRAW_SCHEDULE.drawDateLabel}).
                  </span>
                </label>
                {errors.agreedToRules && (
                  <p role="alert" className="mt-1 text-xs text-[#FF8B97]">
                    {errors.agreedToRules}
                  </p>
                )}
              </div>

              {/* Footer Actions */}
              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
                <div className="text-xs text-white/65 tabular-nums">
                  Draw weight:{' '}
                  <strong className="text-white font-semibold">
                    {ticketWeight} {ticketWeight === 1 ? 'ticket' : 'tickets'}
                  </strong>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-full text-xs font-medium text-white/80 bg-white/8 hover:bg-white/15 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-full text-sm font-semibold text-[#230B12] bg-white hover:bg-[#FFF5E8] shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-transform active:scale-95 whitespace-nowrap"
                  >
                    Claim Free Entry
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
