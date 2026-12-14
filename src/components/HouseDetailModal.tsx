import { useEffect, useState } from 'react';
import { api } from '../api';
import type { BoardingHouse, CommentItem, StudentState } from '../types';
import {
  formatDistance,
  formatPeso,
  getGoogleMapsDirectionsUrl,
  getGoogleMapsPlaceUrl,
  getHouseIconAsset,
} from '../utils/format';
import { KuyaCeeMascot } from './KuyaCeeMascot';
import { SolarIcon } from './SolarIcon';

interface HouseDetailModalProps {
  house: BoardingHouse | null;
  isSaved: boolean;
  defaultStudentName: string;
  defaultStudentProgram: string;
  onClose: () => void;
  onToggleSave: (id: number) => void;
  onContactOwner: (house: BoardingHouse) => void;
  onCommentPosted?: () => void;
  kuyaOutfit: StudentState['kuyaOutfit'];
}

export function HouseDetailModal({
  house,
  isSaved,
  defaultStudentName,
  defaultStudentProgram,
  onClose,
  onToggleSave,
  onContactOwner,
  onCommentPosted,
  kuyaOutfit,
}: HouseDetailModalProps) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);

  // Student comment form
  const [studentName, setStudentName] = useState(defaultStudentName || '');
  const [studentProgram, setStudentProgram] = useState(defaultStudentProgram || 'CSU Student');
  const [commentTag, setCommentTag] = useState('Current Boarder');
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState('');

  // Report modal state
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('Outdated room availability');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);

  // Contact sheet
  const [showContact, setShowContact] = useState(false);

  useEffect(() => {
    if (!house) return;
    setPhotoIdx(0);
    setShowReport(false);
    setReportSuccess(false);
    setShowContact(false);
    setCommentError('');
    setLoadingComments(true);
    api
      .getHouseDetail(house.id)
      .then((res) => setComments(res.comments || []))
      .catch(() => setComments([]))
      .finally(() => setLoadingComments(false));
  }, [house?.id]);

  if (!house) return null;

  const photos =
    house.photos && house.photos.length > 0
      ? house.photos
      : [getHouseIconAsset(house.iconVariant)];

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !commentText.trim()) {
      setCommentError('Please enter your name and comment.');
      return;
    }
    setSubmittingComment(true);
    setCommentError('');
    try {
      const res = await api.postComment(house.id, {
        studentName: studentName.trim(),
        studentProgram: studentProgram.trim() || 'CSU Student',
        tag: commentTag,
        comment: commentText.trim(),
      });
      setComments((prev) => [res.comment, ...prev]);
      setCommentText('');
      onCommentPosted?.();
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Failed to post comment.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.reportProblem(house.id, {
        reason: reportReason,
        details: reportDetails,
        reporterName: studentName || 'CSU Student',
      });
      setReportSuccess(true);
      setReportDetails('');
    } catch {
      // fallback ignore
    }
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-[#17302A]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="relative w-full max-w-[540px] h-[96vh] sm:h-[90vh] bg-white rounded-t-[28px] sm:rounded-[32px] shadow-2xl overflow-hidden flex flex-col">
        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto pb-28">
          {/* Top Photo Gallery matching Figma 03 */}
          <div className="relative h-[225px] sm:h-[250px] bg-gradient-to-b from-[#C9E8FB] to-[#EAF6EE] overflow-hidden">
            <img
              src={photos[photoIdx % photos.length]}
              alt={`${house.name} photo ${photoIdx + 1}`}
              className="w-full h-full object-cover"
            />

            {/* Floating Back & Heart buttons */}
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white shadow-[0_4px_12px_rgba(13,51,38,0.2)] flex items-center justify-center text-[#17302A] hover:text-[#0F7B55] cursor-pointer"
              aria-label="Back"
            >
              <SolarIcon name="alt-arrow-left-bold" size={20} />
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(house.id)}
              className={`absolute top-4 right-4 w-10 h-10 rounded-full bg-white shadow-[0_4px_12px_rgba(13,51,38,0.2)] flex items-center justify-center cursor-pointer ${
                isSaved ? 'text-[#E5484D]' : 'text-[#6B7F78] hover:text-[#E5484D]'
              }`}
              aria-label="Save boarding house"
            >
              <SolarIcon name="heart-bold" size={20} />
            </button>

            {/* Prev/Next photo arrows */}
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#17302A]/60 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Previous photo"
                >
                  <SolarIcon name="alt-arrow-left-bold" size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#17302A]/60 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Next photo"
                >
                  <SolarIcon name="alt-arrow-right-bold" size={16} />
                </button>
              </>
            )}

            {/* Photo counter badge */}
            <div className="absolute left-4 bottom-8 bg-[#17302A]/75 text-white px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-extrabold backdrop-blur-sm">
              <SolarIcon name="gallery-bold" size={14} />
              <span>
                {photoIdx + 1} / {photos.length} · Exterior &amp; rooms
              </span>
            </div>
          </div>

          {/* White rounded detail sheet overlapping bottom of photo */}
          <div className="relative -mt-5 bg-white rounded-t-[28px] px-5 pt-5 space-y-4">
            {/* Title + CSU Accredited badge */}
            <div>
              <h2 className="font-display text-[23px] font-semibold text-[#17302A] leading-tight">
                {house.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                {house.isDemo ? (
                  <span className="inline-flex items-center gap-1.5 bg-[#FFF1C7] text-[#7A4B00] text-[12px] font-extrabold px-3 py-1 rounded-full">
                    DEMO SAMPLE · NOT VERIFIED
                  </span>
                ) : house.accredited ? (
                  <span className="inline-flex items-center gap-1.5 bg-[#DDF2E8] text-[#0A5239] text-[12px] font-extrabold px-3 py-1 rounded-full">
                    <SolarIcon name="check-circle-bold" size={14} className="text-[#0F7B55]" />
                    CSU Accredited
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 bg-[#FFF1C7] text-[#17302A] text-[12px] font-extrabold px-3 py-1 rounded-full">
                    <SolarIcon name="clock-circle-bold" size={14} />
                    {house.accreditationStatus}
                  </span>
                )}
                {!house.isDemo && house.accreditationRef && (
                  <span className="text-[12px] font-semibold text-[#6B7F78]">
                    Ref. {house.accreditationRef} · valid to {house.accreditationValidUntil || 'Mar 2027'}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[13px] font-semibold text-[#6B7F78] flex items-center gap-1.5">
                <SolarIcon name="map-point-bold" size={15} className="text-[#0F7B55]" />
                {house.address} · {formatDistance(house.distanceMeters)} from CSU
              </p>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl border border-[#FFC531]/40 bg-[#FFF8E8] px-3 py-2">
              <KuyaCeeMascot
                mode="ask"
                outfit={kuyaOutfit}
                className="w-12 h-14 shrink-0"
              />
              <p className="text-[12px] font-bold leading-snug text-[#17302A]">
                Take a closer look at the rooms, amenities, and location below.
              </p>
            </div>

            {/* Price + Availability Cards matching Figma 03 */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#EFF9F3] rounded-[18px] px-4 py-3">
                <p className="text-[11px] font-extrabold text-[#6B7F78] tracking-wide">STARTING FROM</p>
                <p className="font-display text-[24px] font-semibold text-[#0F7B55] leading-tight mt-0.5">
                  {formatPeso(house.minPrice)}
                </p>
                <p className="text-[12px] font-semibold text-[#6B7F78]">
                  per month · {house.roomTypes[0]?.category || 'room'}
                </p>
              </div>
              <div className="bg-[#FFF1C7] rounded-[18px] px-4 py-3">
                <p className="text-[11px] font-extrabold text-[#6B7F78] tracking-wide">AVAILABILITY</p>
                <p className="font-display text-[24px] font-semibold text-[#17302A] leading-tight mt-0.5">
                  {house.roomsOpen > 0 ? house.availabilityLabel : 'Full'}
                </p>
                <p className="text-[12px] font-semibold text-[#6B7F78]">
                  updated {house.lastUpdated}
                </p>
              </div>
            </div>

            {/* Rooms & Prices Table */}
            <div>
              <h3 className="font-display text-[17px] font-semibold text-[#17302A] mb-1">
                Rooms &amp; prices
              </h3>
              <div className="divide-y divide-[#E4EBE7]">
                {house.roomTypes.map((room, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-extrabold text-[14px] text-[#17302A]">{room.name}</p>
                      <p className="text-[12px] font-semibold text-[#6B7F78]">{room.details}</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-display text-[16px] font-semibold text-[#0F7B55]">
                        {formatPeso(room.price)}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                          room.openCount > 0
                            ? 'bg-[#DDF2E8] text-[#0A5239]'
                            : 'bg-[#ECEFED] text-[#8A9892]'
                        }`}
                      >
                        {room.openCount > 0 ? `${room.openCount} open` : 'Full'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Inclusions Chips */}
            <div className="flex flex-wrap gap-2">
              {house.inclusions.map((inc) => (
                <span
                  key={inc}
                  className="bg-white border-[1.5px] border-[#E4EBE7] px-3.5 py-1.5 rounded-full text-[12px] font-bold text-[#17302A] shadow-xs"
                >
                  {inc}
                </span>
              ))}
              <span className="bg-[#EFF9F3] border-[1.5px] border-[#DDF2E8] px-3.5 py-1.5 rounded-full text-[12px] font-bold text-[#0A5239]">
                Curfew: {house.curfew}
              </span>
              <span className="bg-[#EFF9F3] border-[1.5px] border-[#DDF2E8] px-3.5 py-1.5 rounded-full text-[12px] font-bold text-[#0A5239]">
                {house.houseType}
              </span>
            </div>

            {/* Note from the owner */}
            <div className="bg-[#FFF8E8] rounded-[18px] p-3.5 flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#0F7B55] text-white font-display font-semibold text-[16px] flex items-center justify-center shrink-0">
                {house.ownerName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-[12px] font-extrabold text-[#6B7F78]">
                  Note from {house.ownerName}
                </p>
                <p className="text-[13px] font-semibold text-[#17302A] leading-snug mt-0.5">
                  {house.ownerNote}
                </p>
                <p className="text-[12px] font-semibold text-[#6B7F78] mt-1.5">
                  <strong className="text-[#17302A]">House Rules:</strong> {house.houseRules}
                </p>
              </div>
            </div>

            {/* Real Google Map Location Card */}
            <div className="rounded-[18px] border border-[#E4EBE7] overflow-hidden">
              <div className="px-3.5 py-2.5 bg-[#EFF9F3] flex items-center justify-between gap-2">
                <span className="text-[12px] font-extrabold text-[#0A5239] flex items-center gap-1.5">
                  <SolarIcon name="map-bold" size={15} />
                  Exact Map Location ({house.lat.toFixed(4)}, {house.lng.toFixed(4)})
                </span>
                <a
                  href={getGoogleMapsPlaceUrl(house.lat, house.lng)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[12px] font-extrabold text-[#0F7B55] hover:underline"
                >
                  Open in Google Maps ↗
                </a>
              </div>
              <iframe
                title={`Google Map for ${house.name}`}
                src={`https://maps.google.com/maps?q=${house.lat},${house.lng}&z=17&output=embed`}
                className="w-full h-40 border-0"
                loading="lazy"
              />
            </div>

            {/* Last Updated & Report a problem */}
            <div className="flex items-center justify-between flex-wrap gap-2 text-[12px]">
              <span className="font-semibold text-[#6B7F78]">Last updated {house.lastUpdated}</span>
              <button
                type="button"
                onClick={() => setShowReport((v) => !v)}
                className="inline-flex items-center gap-1 font-extrabold text-[#E5484D] hover:underline cursor-pointer"
              >
                <SolarIcon name="flag-bold" size={14} />
                Report a problem
              </button>
            </div>

            {showReport && (
              <form
                onSubmit={handleReportSubmit}
                className="bg-[#FFF5F5] border border-[#FECACA] rounded-[18px] p-3.5 space-y-2.5"
              >
                {reportSuccess ? (
                  <p className="text-[13px] font-bold text-[#0A5239]">
                    Thank you! Flag sent to CSU Student Affairs office for verification.
                  </p>
                ) : (
                  <>
                    <p className="text-[13px] font-extrabold text-[#17302A]">
                      Flag outdated price or info
                    </p>
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="w-full bg-white border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-semibold"
                    >
                      <option>Outdated room availability</option>
                      <option>Wrong monthly price</option>
                      <option>Wrong map pin / address</option>
                      <option>Owner unreachable</option>
                    </select>
                    <input
                      type="text"
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Optional note for CSU housing office..."
                      className="w-full bg-white border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-full bg-[#E5484D] text-white text-[12px] font-extrabold cursor-pointer"
                    >
                      Submit Flag
                    </button>
                  </>
                )}
              </form>
            )}

            {/* Student Comments Section (Required by User) */}
            <div className="pt-2 border-t border-[#E4EBE7]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-[18px] font-semibold text-[#17302A] flex items-center gap-2">
                  <SolarIcon name="chat-round-dots-bold" size={20} className="text-[#0F7B55]" />
                  Student Comments ({comments.length})
                </h3>
              </div>

              {/* Add Comment Form */}
              <form
                onSubmit={handlePostComment}
                className="bg-[#FDFBF3] border border-[#E4EBE7] rounded-[20px] p-3.5 space-y-2.5 mb-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Your name (e.g. Marco R.)"
                    className="bg-white border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                  />
                  <input
                    type="text"
                    value={studentProgram}
                    onChange={(e) => setStudentProgram(e.target.value)}
                    placeholder="Program & Year (e.g. BSCS 2nd Yr)"
                    className="bg-white border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['Current Boarder', 'Verified Visit', 'CSU Freshie', 'Parent'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCommentTag(t)}
                      className={`px-3 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer transition ${
                        commentTag === t
                          ? 'bg-[#0F7B55] text-white border-[#0F7B55]'
                          : 'bg-white text-[#6B7F78] border-[#E4EBE7]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Share helpful tips about Wi-Fi, water, curfew, or distance to CSU..."
                  className="w-full bg-white border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                />
                {commentError && (
                  <p className="text-[12px] font-bold text-[#E5484D]">{commentError}</p>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingComment}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F7B55] hover:bg-[#0c6646] disabled:opacity-60 text-white font-display text-[13px] cursor-pointer"
                  >
                    <SolarIcon name="pen-new-square-bold" size={15} />
                    {submittingComment ? 'Posting...' : 'Post Comment'}
                  </button>
                </div>
              </form>

              {/* Comments Feed */}
              {loadingComments ? (
                <p className="text-[13px] text-[#6B7F78]">Loading comments...</p>
              ) : comments.length === 0 ? (
                <p className="text-[13px] font-semibold text-[#6B7F78] text-center py-4">
                  No student comments yet. Be the first to share!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="bg-white border border-[#E4EBE7] rounded-[18px] p-3.5 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-full bg-[#DDF2E8] text-[#0A5239] font-display font-semibold text-[13px] flex items-center justify-center">
                            {c.studentName.charAt(0).toUpperCase()}
                          </span>
                          <div>
                            <p className="text-[13px] font-extrabold text-[#17302A]">
                              {c.studentName}
                              <span className="text-[#6B7F78] font-semibold">
                                {' '}
                                · {c.studentProgram}
                              </span>
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-extrabold bg-[#EFF9F3] text-[#0A5239] px-2.5 py-0.5 rounded-full">
                          {c.tag}
                        </span>
                      </div>
                      <p className="text-[13px] font-semibold text-[#17302A] mt-2 leading-snug">
                        {c.comment}
                      </p>
                      <p className="text-[11px] font-semibold text-[#6B7F78] mt-1.5">
                        {c.createdAt}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Bar matching Figma 03 */}
        <div className="absolute inset-x-0 bottom-0 bg-white border-t border-[#E4EBE7] px-4 py-3 flex items-center gap-2.5 shadow-[0_-6px_18px_rgba(13,51,38,0.1)]">
          <button
            type="button"
            onClick={() => onToggleSave(house.id)}
            className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
              isSaved ? 'bg-[#FFE4E6] text-[#E5484D]' : 'bg-[#FFF1C7] text-[#E5484D]'
            }`}
            aria-label="Save boarding house"
          >
            <SolarIcon name="heart-bold" size={22} />
          </button>

          <a
            href={getGoogleMapsDirectionsUrl(house)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 bg-[#DDF2E8] hover:bg-[#cdebd9] text-[#0A5239] font-display font-semibold text-[15px] px-5 py-3.5 rounded-full transition"
          >
            <SolarIcon name="routing-2-bold" size={18} />
            Directions
          </a>

          <button
            type="button"
            onClick={() => {
              onContactOwner(house);
              setShowContact(true);
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-[#0F7B55] hover:bg-[#0c6646] text-white font-display font-semibold text-[15px] py-3.5 px-5 rounded-full shadow-[0_6px_14px_rgba(13,51,38,0.25)] cursor-pointer transition"
          >
            <SolarIcon name="phone-calling-bold" size={18} />
            Call owner
          </button>
        </div>

        {/* Contact Owner Quick Popup */}
        {showContact && (
          <div className="absolute inset-0 z-20 bg-[#17302A]/45 flex items-end justify-center p-4">
            <div className="w-full bg-white rounded-[24px] p-5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-[19px] font-semibold text-[#17302A]">
                  Contact {house.ownerName}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowContact(false)}
                  className="text-[#6B7F78] cursor-pointer"
                >
                  <SolarIcon name="close-circle-bold" size={22} />
                </button>
              </div>
              <p className="text-[13px] font-semibold text-[#6B7F78]">
                {house.name} · {house.address}
              </p>
              <div className="bg-[#EFF9F3] rounded-2xl p-3.5 flex items-center justify-between">
                <span className="font-display text-[20px] font-semibold text-[#0F7B55]">
                  {house.contactNumber}
                </span>
                <span className="text-[11px] font-extrabold bg-[#DDF2E8] text-[#0A5239] px-2.5 py-1 rounded-full">
                  Verified Owner
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`tel:${house.contactNumber.replace(/[^0-9+]/g, '')}`}
                  className="flex items-center justify-center gap-2 bg-[#0F7B55] text-white font-display font-semibold py-3 rounded-full"
                >
                  <SolarIcon name="phone-bold" size={18} />
                  Call Now
                </a>
                <a
                  href={`sms:${house.contactNumber.replace(/[^0-9+]/g, '')}?body=${encodeURIComponent(
                    `Hello po ${house.ownerName}! I saw ${house.name} on CSU Boarding House Finder. Are there still open rooms?`
                  )}`}
                  className="flex items-center justify-center gap-2 bg-[#FFC531] text-[#17302A] font-display font-semibold py-3 rounded-full"
                >
                  <SolarIcon name="chat-round-line-bold" size={18} />
                  Send SMS
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
