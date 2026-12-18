"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FaCheckCircle,
  FaClock,
  FaCloudUploadAlt,
  FaEdit,
  FaHeadphones,
  FaImage,
  FaMusic,
  FaPause,
  FaPlay,
  FaPlus,
  FaSearch,
  FaStar,
  FaTrash,
  FaVolumeMute,
  FaVolumeUp,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import { getAudioDuration } from "@/utils/audioOptimizer";
import {
  getClientCache,
  invalidateClientCache,
  setClientCache,
} from "@/utils/clientCache";
import {
  createReciterFormSchema,
  upsertTrackFormSchema,
  validateForm,
} from "@/utils/validators";
import {
  FormField,
  Modal,
  Pagination,
  StatCard,
  StatusBadge,
} from "@/components/ui/FormControls";

interface Reciter {
  _id: string;
  name: string;
  arabicName?: string;
  slug: string;
  avatarUrl?: string;
  country?: string;
  style: "murattal" | "mujawwad" | "muallim";
  bitrate: number;
  isFeatured: boolean;
}

interface SurahTrack {
  _id: string;
  surahNumber: number;
  surahName: string;
  arabicName?: string;
  durationSeconds: number;
  audioUrl: string;
}

const TRACKS_PER_PAGE = 10;

const formatTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
};

export default function AudioQuranPage() {
  const cachedReciters =
    getClientCache<{ data?: Reciter[] }>("audio:reciters")?.data ?? [];
  const [reciters, setReciters] = useState<Reciter[]>(cachedReciters);
  const [selectedReciter, setSelectedReciter] = useState<Reciter | null>(
    cachedReciters[0] ?? null,
  );
  const [tracks, setTracks] = useState<SurahTrack[]>([]);
  const [loading, setLoading] = useState(cachedReciters.length === 0);

  // Track search & pagination
  const [trackSearch, setTrackSearch] = useState("");
  const [trackPage, setTrackPage] = useState(1);

  // Single global audio player state (guarantees only 1 track plays at a time)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrack, setPlayingTrack] = useState<SurahTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  // Reciter Modal (Create + Edit)
  const [reciterModal, setReciterModal] = useState(false);
  const [editingReciterId, setEditingReciterId] = useState<string | null>(null);
  const [rForm, setRForm] = useState({
    name: "",
    arabicName: "",
    country: "",
    style: "murattal" as "murattal" | "mujawwad" | "muallim",
    isFeatured: false,
  });
  const [reciterAvatarFile, setReciterAvatarFile] = useState<File | null>(null);
  const [reciterAvatarPreview, setReciterAvatarPreview] = useState("");

  // Track Modal (Create + Edit)
  const [trackModal, setTrackModal] = useState(false);
  const [editingTrack, setEditingTrack] = useState<SurahTrack | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [trackAudioFile, setTrackAudioFile] = useState<File | null>(null);
  const [trackAudioPreview, setTrackAudioPreview] = useState("");
  const [tForm, setTForm] = useState({
    reciterId: "",
    surahNumber: 1,
    surahName: "Al-Fatihah",
    arabicName: "",
    durationSeconds: 60,
    audioUrl: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const fetchReciters = useCallback(async () => {
    try {
      const res = await api.get("/audio-quran/reciters?limit=50");
      const list: Reciter[] = res.data?.data ?? [];
      setReciters(list);
      setClientCache("audio:reciters", res.data);
      if (list.length > 0 && !selectedReciter) {
        setSelectedReciter(list[0]!);
      }
    } catch (err) {
      if (cachedReciters.length === 0) toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedReciter]);

  useEffect(() => {
    fetchReciters();
  }, [fetchReciters]);

  useEffect(() => {
    if (!selectedReciter) return;
    setTrackPage(1);
    const cacheKey = `audio:tracks:${selectedReciter._id}`;
    const cached = getClientCache<{ data?: SurahTrack[] }>(cacheKey);
    if (cached?.data) setTracks(cached.data);

    api
      .get(`/audio-quran/reciters/${selectedReciter._id}/surahs`)
      .then((res) => {
        setTracks(res.data?.data ?? []);
        setClientCache(cacheKey, res.data);
      })
      .catch(() => setTracks([]));
  }, [selectedReciter]);

  // Single-player toggle: pauses previous track and plays the new one
  const handleTogglePlay = (track: SurahTrack) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!track.audioUrl) {
      toast.error("Audio URL is missing for this track");
      return;
    }

    if (playingTrack?._id === track._id) {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        audio
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setIsPlaying(false);
            toast.error("Unable to play audio stream");
          });
      }
      return;
    }

    audio.pause();
    audio.src = track.audioUrl;
    audio.currentTime = 0;
    setPlayingTrack(track);
    setCurrentTime(0);
    setAudioDuration(track.durationSeconds || 0);
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        setIsPlaying(false);
        toast.error("Unable to play audio stream");
      });
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const handleToggleMute = () => {
    if (!audioRef.current) return;
    audioRef.current.muted = !isMuted;
    setIsMuted((m) => !m);
  };

  const openCreateReciter = () => {
    setErrors({});
    setEditingReciterId(null);
    setRForm({
      name: "",
      arabicName: "",
      country: "",
      style: "murattal",
      isFeatured: false,
    });
    setReciterAvatarFile(null);
    setReciterAvatarPreview("");
    setReciterModal(true);
  };

  const openEditReciter = (r: Reciter, e: React.MouseEvent) => {
    e.stopPropagation();
    setErrors({});
    setEditingReciterId(r._id);
    setRForm({
      name: r.name,
      arabicName: r.arabicName ?? "",
      country: r.country ?? "",
      style: r.style,
      isFeatured: r.isFeatured,
    });
    setReciterAvatarFile(null);
    setReciterAvatarPreview(r.avatarUrl ?? "");
    setReciterModal(true);
  };

  const openCreateTrack = () => {
    setErrors({});
    setEditingTrack(null);
    setTrackAudioFile(null);
    setTrackAudioPreview("");
    setUploadProgress(0);
    setTForm({
      reciterId: selectedReciter?._id ?? reciters[0]?._id ?? "",
      surahNumber: tracks.length + 1 <= 114 ? tracks.length + 1 : 1,
      surahName: "",
      arabicName: "",
      durationSeconds: 60,
      audioUrl: "",
    });
    setTrackModal(true);
  };

  const openEditTrack = (track: SurahTrack) => {
    setErrors({});
    setEditingTrack(track);
    setTrackAudioFile(null);
    setTrackAudioPreview(track.audioUrl);
    setUploadProgress(0);
    setTForm({
      reciterId: selectedReciter?._id ?? "",
      surahNumber: track.surahNumber,
      surahName: track.surahName,
      arabicName: track.arabicName ?? "",
      durationSeconds: track.durationSeconds,
      audioUrl: track.audioUrl,
    });
    setTrackModal(true);
  };

  const handleDeleteReciter = async (r: Reciter, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Delete reciter "${r.name}" and all their tracks?`)) return;
    try {
      await api.delete(`/audio-quran/admin/reciters/${r._id}`);
      toast.success("Reciter deleted");
      invalidateClientCache("audio:");
      if (selectedReciter?._id === r._id) {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.removeAttribute("src");
          audioRef.current.load();
          setIsPlaying(false);
          setPlayingTrack(null);
        }
        const remaining = reciters.filter((item) => item._id !== r._id);
        setSelectedReciter(remaining[0] ?? null);
      }
      setReciters((prev) => prev.filter((item) => item._id !== r._id));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDeleteTrack = async (track: SurahTrack) => {
    if (!confirm(`Delete track "${track.surahNumber}. ${track.surahName}"?`)) return;
    try {
      await api.delete(`/audio-quran/admin/tracks/${track._id}`);
      toast.success("Track deleted");
      if (selectedReciter) {
        invalidateClientCache(`audio:tracks:${selectedReciter._id}`);
      }
      if (playingTrack?._id === track._id && audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
        setIsPlaying(false);
        setPlayingTrack(null);
      }
      setTracks((prev) => prev.filter((item) => item._id !== track._id));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      return;
    }
    setReciterAvatarFile(file);
    setReciterAvatarPreview(URL.createObjectURL(file));
  };

  const handleAudioFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      toast.error("Audio file must be <= 50MB");
      return;
    }

    const localDuration = await getAudioDuration(file);
    setTrackAudioFile(file);
    setTrackAudioPreview(URL.createObjectURL(file));
    setTForm((prev) => ({
      ...prev,
      durationSeconds: localDuration,
    }));
    toast.success("Audio selected. Click Save Track to upload.");
  };

  const handleSaveReciter = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(createReciterFormSchema, rForm);
    if (!v.success) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("name", v.data.name);
      fd.append("style", v.data.style ?? "murattal");
      fd.append("isFeatured", String(v.data.isFeatured ?? false));
      if (v.data.arabicName) fd.append("arabicName", v.data.arabicName);
      if (v.data.country) fd.append("country", v.data.country);
      if (reciterAvatarFile) {
        fd.append("avatar", reciterAvatarFile);
      }

      if (editingReciterId) {
        const res = await api.patch(
          `/audio-quran/admin/reciters/${editingReciterId}`,
          fd,
          { headers: { "Content-Type": "multipart/form-data" } },
        );
        const updated = res.data?.data as Reciter | undefined;
        if (updated && selectedReciter?._id === editingReciterId) {
          setSelectedReciter(updated);
        }
        toast.success("Reciter updated");
      } else {
        await api.post("/audio-quran/admin/reciters", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success("Reciter created");
      }

      invalidateClientCache("audio:");
      setReciterModal(false);
      fetchReciters();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpsertTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(upsertTrackFormSchema, tForm);
    if (!v.success) {
      setErrors(v.errors);
      return;
    }
    if (!trackAudioFile && !v.data.audioUrl) {
      setErrors({ audioUrl: "Please select an audio file or enter an audio URL" });
      return;
    }
    setErrors({});
    setSubmitting(true);
    setUploadProgress(0);

    try {
      const fd = new FormData();
      fd.append("reciterId", v.data.reciterId);
      fd.append("surahNumber", String(v.data.surahNumber));
      fd.append("surahName", v.data.surahName);
      fd.append("durationSeconds", String(v.data.durationSeconds));
      if (v.data.arabicName) fd.append("arabicName", v.data.arabicName);
      if (v.data.audioUrl) fd.append("audioUrl", v.data.audioUrl);
      if (trackAudioFile) fd.append("audio", trackAudioFile);

      await api.post("/audio-quran/admin/tracks", fd, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });
      toast.success(editingTrack ? "Surah track updated" : "Surah track added");
      invalidateClientCache(`audio:tracks:${v.data.reciterId}`);
      setTrackModal(false);
      setTrackAudioFile(null);
      setTrackAudioPreview("");
      if (selectedReciter?._id === v.data.reciterId) {
        const res = await api.get(
          `/audio-quran/reciters/${selectedReciter._id}/surahs`,
        );
        setTracks(res.data?.data ?? []);
        setClientCache(`audio:tracks:${selectedReciter._id}`, res.data);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTracks = useMemo(() => {
    const q = trackSearch.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.surahName.toLowerCase().includes(q) ||
        (t.arabicName || "").includes(trackSearch.trim()) ||
        String(t.surahNumber) === q,
    );
  }, [tracks, trackSearch]);

  const trackTotalPages = Math.max(
    1,
    Math.ceil(filteredTracks.length / TRACKS_PER_PAGE),
  );
  const paginatedTracks = useMemo(() => {
    const start = (trackPage - 1) * TRACKS_PER_PAGE;
    return filteredTracks.slice(start, start + TRACKS_PER_PAGE);
  }, [filteredTracks, trackPage]);

  const featuredCount = reciters.filter((r) => r.isFeatured).length;
  const totalMinutes = Math.round(
    tracks.reduce((sum, t) => sum + (t.durationSeconds || 0), 0) / 60,
  );

  return (
    <div className="space-y-5">
      {/* Hidden Single Audio Element */}
      <audio
        ref={audioRef}
        onTimeUpdate={() => {
          if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
        }}
        onLoadedMetadata={() => {
          if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
            setAudioDuration(audioRef.current.duration);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onError={() => {
          setIsPlaying(false);
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Audio Quran</h1>
          <p className="text-xs text-slate-500">
            Manage Qari profiles, stream recitations, and edit Surah audio tracks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openCreateReciter}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FaPlus className="w-3 h-3" /> Add Reciter
          </button>
          <button
            type="button"
            onClick={openCreateTrack}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold"
          >
            <FaMusic className="w-3 h-3" /> Add Surah Track
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Total Reciters"
          value={reciters.length}
          sub="Active Qari profiles"
          icon={<FaHeadphones className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Featured Qaris"
          value={featuredCount}
          sub="Highlighted on home"
          icon={<FaStar className="w-4 h-4" />}
          tone="amber"
        />
        <StatCard
          label="Surah Tracks"
          value={tracks.length}
          sub={selectedReciter?.name || "Select a reciter"}
          icon={<FaMusic className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Total Duration"
          value={`${totalMinutes} min`}
          sub="Selected reciter audio"
          icon={<FaClock className="w-4 h-4" />}
          tone="purple"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Reciters Sidebar Panel */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden h-fit">
          <div className="px-4 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-800 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <FaHeadphones className="w-4 h-4 text-emerald-700" /> Reciters (
              {reciters.length})
            </span>
          </div>
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-400">Loading...</div>
          ) : reciters.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No reciters added yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {reciters.map((r) => {
                const isSelected = selectedReciter?._id === r._id;
                return (
                  <div
                    key={r._id}
                    onClick={() => setSelectedReciter(r)}
                    className={`p-3.5 transition flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? "bg-emerald-50/90 border-l-4 border-l-emerald-700"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {r.avatarUrl ? (
                        <img
                          src={r.avatarUrl}
                          alt={r.name}
                          className="w-10 h-10 rounded-full object-cover border border-emerald-200 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-bold text-sm flex items-center justify-center border border-emerald-200 shrink-0">
                          {r.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {r.name}
                        </p>
                        <p className="text-[11px] text-slate-500 capitalize truncate">
                          {r.style}
                          {r.country ? ` • ${r.country}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {r.isFeatured && <StatusBadge status="active" />}
                      <button
                        type="button"
                        onClick={(e) => openEditReciter(r, e)}
                        title="Edit Reciter"
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-emerald-800 hover:bg-emerald-50"
                      >
                        <FaEdit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteReciter(r, e)}
                        title="Delete Reciter"
                        className="p-1.5 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                      >
                        <FaTrash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tracks Panel */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
          {/* Header + Search */}
          <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-sm text-slate-900">
                {selectedReciter
                  ? `Surah Tracks — ${selectedReciter.name}`
                  : "Select a Reciter"}
              </h2>
              <p className="text-[11px] text-slate-400">
                {filteredTracks.length} track(s) available
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <FaSearch className="w-3 h-3 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackSearch}
                onChange={(e) => {
                  setTrackPage(1);
                  setTrackSearch(e.target.value);
                }}
                placeholder="Search surah name or #..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>
          </div>

          {/* Now Playing Bar */}
          {playingTrack && (
            <div className="px-5 py-3 bg-[#062c22] text-white flex flex-col sm:flex-row sm:items-center gap-3 border-b border-emerald-900">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => handleTogglePlay(playingTrack)}
                  className="w-9 h-9 rounded-full bg-amber-400 text-[#062c22] flex items-center justify-center shrink-0 hover:bg-amber-300 transition"
                >
                  {isPlaying ? (
                    <FaPause className="w-3.5 h-3.5" />
                  ) : (
                    <FaPlay className="w-3.5 h-3.5 ml-0.5" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold truncate">
                      {playingTrack.surahNumber}. {playingTrack.surahName}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-200 shrink-0 ml-2">
                      {formatTime(currentTime)} /{" "}
                      {formatTime(audioDuration || playingTrack.durationSeconds)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, audioDuration || playingTrack.durationSeconds)}
                    value={Math.min(
                      currentTime,
                      audioDuration || playingTrack.durationSeconds,
                    )}
                    onChange={handleSeek}
                    className="w-full accent-amber-400 h-1.5 cursor-pointer"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleMute}
                className="p-2 rounded-lg bg-emerald-900/70 text-emerald-100 hover:text-white self-end sm:self-center"
                title={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? (
                  <FaVolumeMute className="w-4 h-4" />
                ) : (
                  <FaVolumeUp className="w-4 h-4" />
                )}
              </button>
            </div>
          )}

          {/* Track List */}
          {paginatedTracks.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">
              No audio tracks found for this reciter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {paginatedTracks.map((t) => {
                const active = playingTrack?._id === t._id;
                return (
                  <div
                    key={t._id}
                    className={`px-5 py-3.5 flex items-center justify-between gap-4 transition ${
                      active ? "bg-emerald-50/70" : "hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePlay(t)}
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition ${
                          active && isPlaying
                            ? "bg-emerald-800 text-amber-300 shadow-sm"
                            : "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                        }`}
                        title={active && isPlaying ? "Pause" : "Play"}
                      >
                        {active && isPlaying ? (
                          <FaPause className="w-3.5 h-3.5" />
                        ) : (
                          <FaPlay className="w-3.5 h-3.5 ml-0.5" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                            {t.surahNumber}
                          </span>
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {t.surahName}
                          </p>
                          {t.arabicName && (
                            <span
                              className="text-sm text-slate-500 hidden sm:inline"
                              dir="rtl"
                            >
                              {t.arabicName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono text-slate-600 mr-1">
                        {formatTime(t.durationSeconds)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditTrack(t)}
                        title="Edit Surah Track"
                        className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-emerald-800 hover:bg-emerald-50"
                      >
                        <FaEdit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTrack(t)}
                        title="Delete Surah Track"
                        className="p-2 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                      >
                        <FaTrash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <Pagination
            page={trackPage}
            totalPages={trackTotalPages}
            total={filteredTracks.length}
            onPageChange={setTrackPage}
          />
        </div>
      </div>

      {/* Create / Edit Reciter Modal */}
      <Modal
        open={reciterModal}
        onClose={() => setReciterModal(false)}
        title={editingReciterId ? "Edit Reciter" : "Add New Reciter"}
      >
        <form onSubmit={handleSaveReciter} className="space-y-4" noValidate>
          <FormField label="Name" required error={errors.name}>
            <input
              type="text"
              value={rForm.name}
              onChange={(e) => setRForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Mishary Rashid Alafasy"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>

          <FormField label="Reciter Photo (Optional)">
            <div className="flex items-center gap-3">
              {reciterAvatarPreview ? (
                <img
                  src={reciterAvatarPreview}
                  alt="Preview"
                  className="w-11 h-11 rounded-full object-cover border border-emerald-200 shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-700 font-bold text-sm flex items-center justify-center border border-emerald-200 shrink-0">
                  {(rForm.name || "Q").charAt(0).toUpperCase()}
                </div>
              )}
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold cursor-pointer hover:bg-emerald-100">
                <FaImage className="w-3.5 h-3.5" />
                {reciterAvatarFile ? reciterAvatarFile.name : "Upload Photo"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </FormField>

          <FormField label="Style" error={errors.style}>
            <select
              value={rForm.style}
              onChange={(e) =>
                setRForm({ ...rForm, style: e.target.value as typeof rForm.style })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="murattal">Murattal</option>
              <option value="mujawwad">Mujawwad</option>
              <option value="muallim">Muallim</option>
            </select>
          </FormField>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={rForm.isFeatured}
              onChange={(e) => setRForm({ ...rForm, isFeatured: e.target.checked })}
            />
            Featured on Audio Quran Home
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReciterModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-semibold disabled:opacity-60"
            >
              {submitting
                ? "Saving..."
                : editingReciterId
                  ? "Update Reciter"
                  : "Create Reciter"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Upsert / Edit Track Modal */}
      <Modal
        open={trackModal}
        onClose={() => setTrackModal(false)}
        title={
          editingTrack
            ? `Edit Track — ${editingTrack.surahNumber}. ${editingTrack.surahName}`
            : "Add / Update Surah Audio Track"
        }
      >
        <form onSubmit={handleUpsertTrack} className="space-y-4" noValidate>
          <FormField label="Reciter" required error={errors.reciterId}>
            <select
              value={tForm.reciterId}
              disabled={Boolean(editingTrack)}
              onChange={(e) => setTForm({ ...tForm, reciterId: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white disabled:bg-slate-50"
            >
              <option value="">Select Reciter</option>
              {reciters.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.name}
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Surah Number (1-114)" required error={errors.surahNumber}>
              <input
                type="number"
                min={1}
                max={114}
                disabled={Boolean(editingTrack)}
                value={tForm.surahNumber}
                onChange={(e) =>
                  setTForm({ ...tForm, surahNumber: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50"
              />
            </FormField>
            <FormField label="Duration (seconds)" required error={errors.durationSeconds}>
              <input
                type="number"
                min={1}
                value={tForm.durationSeconds}
                onChange={(e) =>
                  setTForm({ ...tForm, durationSeconds: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </FormField>
          </div>

          <FormField label="Surah Name" required error={errors.surahName}>
            <input
              type="text"
              value={tForm.surahName}
              onChange={(e) => setTForm({ ...tForm, surahName: e.target.value })}
              placeholder="Al-Fatihah"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>

          <FormField
            label="Select Audio File (Uploaded & Optimized on Save)"
            hint="MP3, WAV, M4A, OGG, AAC up to 50MB"
          >
            <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 cursor-pointer transition text-center">
              <FaCloudUploadAlt className="w-6 h-6 text-emerald-700 mb-1" />
              <span className="text-xs font-semibold text-emerald-900">
                {trackAudioFile
                  ? `${trackAudioFile.name} (${(trackAudioFile.size / (1024 * 1024)).toFixed(2)} MB)`
                  : editingTrack
                    ? "Click to replace audio file (optional)"
                    : "Click to select audio file"}
              </span>
              <input
                type="file"
                accept="audio/*"
                disabled={submitting}
                onChange={handleAudioFileChange}
                className="hidden"
              />
            </label>
            {trackAudioPreview && (
              <div className="mt-2 space-y-1">
                <p className="text-[11px] font-medium text-emerald-700 flex items-center gap-1">
                  <FaCheckCircle className="w-3 h-3" /> Preview ready (
                  {tForm.durationSeconds}s)
                </p>
                <audio
                  controls
                  preload="metadata"
                  src={trackAudioPreview}
                  className="w-full h-9"
                />
              </div>
            )}
          </FormField>

          <FormField
            label="Or Audio URL (Optional if file selected)"
            error={errors.audioUrl}
          >
            <input
              type="url"
              placeholder="https://res.cloudinary.com/..."
              value={tForm.audioUrl}
              onChange={(e) => setTForm({ ...tForm, audioUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTrackModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-semibold disabled:opacity-60"
            >
              {submitting
                ? trackAudioFile
                  ? `Uploading (${uploadProgress}%)...`
                  : "Saving..."
                : editingTrack
                  ? "Update Track"
                  : "Save Track"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
