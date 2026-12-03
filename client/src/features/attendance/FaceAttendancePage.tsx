import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Farm, Shed, Shift } from "../../api/types.js";
import { apiClient } from "../../api/client.js";
import { fetchSheds } from "../../api/resources.js";
import { useAuth } from "../../auth/use-auth.js";
import {
  processFrame,
  bulkMarkFaceAttendanceWithOffline,
  type FrameProcessResult,
  type ProcessedFace,
  type FaceAttendanceRecord,
} from "../../api/face-attendance.api.js";
import { getCurrentShift, validateShiftTiming } from "../../lib/shift-timing.js";

import type { FaceSelection } from "./face-attendance/face-attendance.types.js";
import { styles } from "./face-attendance/face-attendance.styles.js";
import { useFaceAttendanceGps } from "./face-attendance/useFaceAttendanceGps.js";
import { useFaceAiHealth } from "./face-attendance/useFaceAiHealth.js";
import { FaceAiHealthBanners } from "./face-attendance/FaceAiHealthBanners.js";
import { GpsGuidanceBanners } from "./face-attendance/GpsGuidanceBanners.js";
import { FaceAttendanceControls } from "./face-attendance/FaceAttendanceControls.js";
import { FaceStepper } from "./face-attendance/FaceStepper.js";
import { FaceViewfinder } from "./face-attendance/FaceViewfinder.js";
import { FaceAttendanceFeedback } from "./face-attendance/FaceAttendanceFeedback.js";
import { FaceCard } from "./face-attendance/FaceCard.js";
import { TourOverlay } from "../../components/TourOverlay.js";
import { HelpIcon } from "../../components/icons.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { Target } from "lucide-react";
import "./Attendance.css";

/**
 * Assign each detected face to the best candidate person using greedy dedup:
 * faces are processed highest-similarity-first, and a person can be assigned to
 * at most one face. Shared by the camera and file-upload paths so the two flows
 * behave identically.
 */
function buildFaceSelections(faces: ProcessedFace[]): FaceSelection[] {
  const assignedPersonIds = new Set<string>();

  const priorities = faces
    .map((face) => ({
      face,
      topSimilarity: face.candidates[0]?.similarity ?? 0,
    }))
    .sort((a, b) => b.topSimilarity - a.topSimilarity);

  const selectionsMap = new Map<number, FaceSelection>();

  for (const { face } of priorities) {
    // Find the highest candidate not already assigned to another face.
    const eligible = face.candidates.find(
      (c) => c.similarity >= 0.4 && !assignedPersonIds.has(c.id),
    );

    if (eligible) {
      assignedPersonIds.add(eligible.id);
      selectionsMap.set(face.faceIndex, {
        faceIndex: face.faceIndex,
        personId: eligible.id,
        personType: eligible.personType,
      });
    } else {
      selectionsMap.set(face.faceIndex, {
        faceIndex: face.faceIndex,
        personId: null,
        personType: null,
      });
    }
  }

  return faces.map(
    (f) =>
      selectionsMap.get(f.faceIndex) || {
        faceIndex: f.faceIndex,
        personId: null,
        personType: null,
      },
  );
}

export function FaceAttendancePage(): React.ReactElement {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Face AI Circuit Breaker & Health Hook
  const {
    faceAiStatus,
    setFaceAiStatus,
    checkingHealth,
    faceAiWarmingUp,
    warmingUpCountdown,
    checkFaceAiHealth,
  } = useFaceAiHealth();

  // GPS Location Hook
  const {
    location,
    locationStatus,
    hasValidLocation,
    deviceLocationOff,
    locationPermissionDenied,
    gpsTimedOut,
    isGpsLoading,
    isIOS,
    locationSource,
    accuracy,
    ipAddress,
    ipFallbackActive,
    canUseFallback,
    requestGpsLocation,
    useFallbackLocation,
  } = useFaceAttendanceGps();

  // Farm & Shed Selection
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string>("");

  const [sheds, setSheds] = useState<Shed[]>([]);
  const [selectedShedId, setSelectedShedId] = useState<string>("");

  // Shift Selection auto-initialized to current real-time window
  const [selectedShift, setSelectedShift] = useState<Shift>(() => getCurrentShift());

  // Camera State
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraError, setCameraError] = useState<string | null>(null);

  // First-run interactive tour for this page.
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("poultryops_face_tour_seen") !== "1";
    } catch {
      return true;
    }
  });

  // Image & Processing State
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<FrameProcessResult | null>(null);
  const [processing, setProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<{
    markedCount: number;
    duplicateCount: number;
  } | null>(null);

  // Face Identity Selections
  const [selections, setSelections] = useState<FaceSelection[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 1. Load farms once on mount (not during render — avoids a render-time side
  // effect that is fragile under StrictMode double-rendering).
  useEffect(() => {
    const controller = new AbortController();
    apiClient
      .get<{ farms: Farm[] }>("/farms", { signal: controller.signal })
      .then((data) => {
        const list = data?.farms || [];
        setFarms(list);
        if (user?.scope?.farmId && list.some((f) => f.id === user.scope.farmId)) {
          setSelectedFarmId(user.scope.farmId);
        } else if (list.length > 0 && list[0]) {
          setSelectedFarmId(list[0].id);
        }
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        // Ignore other errors; the page stays usable without farms loaded.
      });
    return () => controller.abort();
  }, [user?.scope?.farmId]);

  // 2. Load Sheds when Farm changes
  useEffect(() => {
    if (!selectedFarmId) {
      setSheds([]);
      setSelectedShedId("");
      return;
    }

    fetchSheds({ farmId: selectedFarmId })
      .then((list) => {
        setSheds(list || []);
        if (list?.length === 1 && list[0]) {
          setSelectedShedId(list[0].id);
        } else {
          setSelectedShedId("");
        }
      })
      .catch(() => {
        setSheds([]);
      });
  }, [selectedFarmId]);

  // 3. Camera cleanup & stream attachment
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (cameraActive && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive, facingMode]);

  // 4. Start Camera
  const startCamera = async (targetFacingMode?: "user" | "environment") => {
    setCameraError(null);
    setImagePreviewUrl(null);
    setResult(null);
    setSubmitResult(null);
    setError(null);
    const modeToUse = targetFacingMode || facingMode;
    setFacingMode(modeToUse);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    const isBackCamera = modeToUse === "environment";

    const videoConstraints: MediaTrackConstraints = isBackCamera
      ? {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        }
      : {
          facingMode: { ideal: "user" },
          aspectRatio: { ideal: 3 / 4 },
          width: { ideal: 720 },
          height: { ideal: 960 },
        };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      try {
        const fallbackConstraints: MediaTrackConstraints = isBackCamera
          ? { facingMode: { ideal: "environment" } }
          : { facingMode: { ideal: "user" } };
        const fallbackStream = await navigator.mediaDevices.getUserMedia({
          video: fallbackConstraints,
        });
        streamRef.current = fallbackStream;
        setCameraActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = fallbackStream;
          videoRef.current.play().catch(() => {});
        }
      } catch (fallbackErr: any) {
        try {
          const genericStream = await navigator.mediaDevices.getUserMedia({ video: true });
          streamRef.current = genericStream;
          setCameraActive(true);
          if (videoRef.current) {
            videoRef.current.srcObject = genericStream;
            videoRef.current.play().catch(() => {});
          }
        } catch (lastErr: any) {
          setCameraError(
            err.name === "NotAllowedError" ||
              fallbackErr.name === "NotAllowedError" ||
              lastErr.name === "NotAllowedError"
              ? "Camera access denied. Please grant permission."
              : "Could not open camera: " +
                  (err.message || fallbackErr.message || lastErr.message || "Unknown error"),
          );
          stopCamera();
        }
      }
    }
  };

  const toggleCamera = async () => {
    const nextFacing = facingMode === "user" ? "environment" : "user";
    await startCamera(nextFacing);
  };

  // 5. Frame capture & recognition
  const captureFrameAndProcess = async () => {
    if (!selectedFarmId) {
      setError("Please select a farm first.");
      return;
    }

    if (!hasValidLocation) {
      setError(
        "⛔ Attendance Blocked: Valid GPS location is mandatory to capture attendance. Please enable device GPS / allow location access.",
      );
      return;
    }

    let fileToProcess: File | null = null;

    if (cameraActive && videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement("canvas");
      const isBack = facingMode === "environment";
      const vw = video.videoWidth || (isBack ? 1280 : 720);
      const vh = video.videoHeight || (isBack ? 720 : 960);
      const currentRatio = vw / vh;

      let sx = 0;
      let sy = 0;
      let sWidth = vw;
      let sHeight = vh;

      if (isBack) {
        // Adapt to phone orientation: portrait 3/4 if held vertically, 16/9 if held horizontally
        const isPortrait = vw < vh;
        const targetRatio = isPortrait ? 3 / 4 : 16 / 9;
        if (Math.abs(currentRatio - targetRatio) > 0.04) {
          if (currentRatio < targetRatio) {
            sWidth = vw;
            sHeight = Math.round(vw / targetRatio);
            sx = 0;
            sy = Math.round((vh - sHeight) / 2);
          } else {
            sHeight = vh;
            sWidth = Math.round(vh * targetRatio);
            sy = 0;
            sx = Math.round((vw - sWidth) / 2);
          }
        }
      } else {
        if (currentRatio > 1) {
          const targetRatio = 3 / 4;
          sHeight = vh;
          sWidth = Math.round(vh * targetRatio);
          sy = 0;
          sx = Math.round((vw - sWidth) / 2);
        }
      }

      // Cap maximum dimension to 1280 to prevent massive 4K/1080p uploads on mobile
      const MAX_DIM = 1280;
      let outWidth = sWidth;
      let outHeight = sHeight;
      if (outWidth > MAX_DIM || outHeight > MAX_DIM) {
        if (outWidth > outHeight) {
          outHeight = Math.round((outHeight * MAX_DIM) / outWidth);
          outWidth = MAX_DIM;
        } else {
          outWidth = Math.round((outWidth * MAX_DIM) / outHeight);
          outHeight = MAX_DIM;
        }
      }

      canvas.width = outWidth;
      canvas.height = outHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, sx, sy, sWidth, sHeight, 0, 0, outWidth, outHeight);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.85),
        );
        if (blob) {
          fileToProcess = new File([blob], "camera_capture.jpg", {
            type: "image/jpeg",
          });
          setImagePreviewUrl(URL.createObjectURL(blob));
          stopCamera();
        }
      }
    }

    if (!fileToProcess) {
      setError("No camera frame or image file available.");
      return;
    }

    setProcessing(true);
    setError(null);
    setResult(null);
    setSubmitResult(null);

    try {
      const res = await processFrame(fileToProcess, selectedFarmId);
      setResult(res);

      // Smart multi-face dedup is shared with the file-upload path so both
      // flows assign people the same way (one person per face, best-match-first).
      setSelections(buildFaceSelections(res.faces));
    } catch (err: any) {
      const errMsg = err?.message || "";
      const isConnectionError =
        err?.code === "FACE_AI_CIRCUIT_OPEN" ||
        errMsg.includes("circuit breaker") ||
        (errMsg.includes("Face AI service is unavailable") &&
          (err?.status === 503 || err?.status === 502)) ||
        errMsg.includes("ECONNREFUSED") ||
        err?.status === 503 ||
        err?.status === 502;

      if (isConnectionError) {
        setFaceAiStatus({
          online: false,
          circuitBreakerState: "OPEN",
          message: errMsg,
          fallbackMode: "MANUAL_ATTENDANCE",
        });
        setError(errMsg || "Face AI biometric service is temporarily unavailable.");
      } else {
        if (
          errMsg.includes("decode") ||
          errMsg.includes("corrupt") ||
          errMsg.includes("format") ||
          errMsg.includes("Image processing") ||
          err?.status === 400 ||
          err?.status === 422
        ) {
          setError(
            "Unable to process this image. Please capture a clearer photo with good lighting.",
          );
        } else {
          setError(errMsg || "Failed to process face frame. Please try taking another photo.");
        }
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedFarmId) return;

    if (!hasValidLocation) {
      setError(
        "⛔ Attendance Blocked: Valid GPS location is mandatory to process attendance. Please enable device GPS / grant location access.",
      );
      e.target.value = "";
      return;
    }

    stopCamera();
    setImagePreviewUrl(URL.createObjectURL(file));
    setResult(null);
    setSubmitResult(null);
    setError(null);
    setSelections([]);

    setProcessing(true);
    try {
      const res = await processFrame(file, selectedFarmId);
      setResult(res);

      // Same dedup algorithm as the camera path.
      setSelections(buildFaceSelections(res.faces));
    } catch (err: any) {
      const errMsg = err?.message || "";
      const isConnectionError =
        err?.code === "FACE_AI_CIRCUIT_OPEN" ||
        errMsg.includes("circuit breaker") ||
        (errMsg.includes("Face AI service is unavailable") &&
          (err?.status === 503 || err?.status === 502)) ||
        errMsg.includes("ECONNREFUSED") ||
        err?.status === 503 ||
        err?.status === 502;

      if (isConnectionError) {
        setFaceAiStatus({
          online: false,
          circuitBreakerState: "OPEN",
          message: errMsg,
          fallbackMode: "MANUAL_ATTENDANCE",
        });
        setError(errMsg || "Face AI biometric service is temporarily unavailable.");
      } else {
        if (
          errMsg.includes("decode") ||
          errMsg.includes("corrupt") ||
          errMsg.includes("format") ||
          errMsg.includes("Image processing") ||
          err?.status === 400 ||
          err?.status === 422
        ) {
          setError(
            "Unable to process this image. Please upload a clearer photo with good lighting.",
          );
        } else {
          setError(errMsg || "Failed to process image. Please try uploading a cleaner photo.");
        }
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleSelectionChange = useCallback(
    (faceIndex: number, candidateId: string, personType: "EMPLOYEE" | "WORKER") => {
      setSelections((prev) =>
        prev.map((s) =>
          s.faceIndex === faceIndex ? { ...s, personId: candidateId, personType } : s,
        ),
      );
    },
    [],
  );

  const acRoomShed = sheds.find(
    (s) => s.number.toLowerCase() === "ac room" || s.number.toLowerCase().includes("ac room"),
  );

  const handleSubmitAttendance = useCallback(async () => {
    if (!result) return;

    if (!hasValidLocation || !location) {
      setError(
        "⛔ Attendance Blocked: Valid non-zero GPS location is strictly required to record attendance. Please enable device GPS / allow location access.",
      );
      return;
    }

    const timingValidation = validateShiftTiming(selectedShift);
    if (!timingValidation.allowed) {
      setError(
        timingValidation.message || "Attendance submission blocked due to shift timing restriction.",
      );
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const records: FaceAttendanceRecord[] = [];

    const lat = location.latitude;
    const lng = location.longitude;

    const resolvedShedId =
      selectedShedId === "AC_ROOM"
        ? (acRoomShed?.id ?? "AC_ROOM")
        : (selectedShedId || undefined);

    for (const sel of selections) {
      if (!sel.personId || !sel.personType) continue;

      const face = result.faces.find((f) => f.faceIndex === sel.faceIndex);
      if (!face) continue;

      const topCandidate = face.candidates.find((c) => c.id === sel.personId);

      const record: FaceAttendanceRecord = {
        employeeId: sel.personType === "EMPLOYEE" ? sel.personId : undefined,
        workerId: sel.personType === "WORKER" ? sel.personId : undefined,
        shedId: resolvedShedId,
        date: today,
        shift: selectedShift,
        status: "PRESENT",
        latitude: lat,
        longitude: lng,
        locationSource,
        accuracy: accuracy ?? undefined,
        ipAddress: ipAddress ?? undefined,
        livenessScore: face.livenessScore ?? undefined,
        qualityScore: face.qualityScore ?? undefined,
        confidenceScore: topCandidate?.similarity ?? undefined,
      };

      records.push(record);
    }

    if (records.length === 0) {
      setError("No faces selected for attendance marking");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const saved = await bulkMarkFaceAttendanceWithOffline(records);

      if (saved.queued) {
        // Queued offline — the global OfflineNotice shows the pending count and
        // the queue syncs when connectivity returns.
        setSubmitResult({
          markedCount: records.length,
          duplicateCount: 0,
        });
        return;
      }

      const res = saved.response;
      setSubmitResult({
        markedCount: res.markedCount,
        duplicateCount: res.duplicateCount,
      });
    } catch (err: any) {
      setError(err.message || "Failed to submit attendance");
    } finally {
      setSubmitting(false);
    }
  }, [result, selections, selectedShift, selectedShedId, location, acRoomShed]);

  const confirmedCount = selections.filter((s) => s.personId).length;
  const shiftCheck = validateShiftTiming(selectedShift);

  // Step-by-step progress phase: setup → capture → confirm → done.
  const step = submitResult
    ? 4
    : result && result.faces.length > 0
      ? 3
      : cameraActive || imagePreviewUrl
        ? 2
        : 1;

  return (
    <div style={styles.page}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}><Target size={20} style={{ verticalAlign: "middle", marginRight: 8 }} /> {t("attendance.faceAttendance")}{" "}<SpeakButton labelKey="attendance.faceAttendance" /></h1>
        <p style={styles.subtitle}>
          {t("faceAttendance.subtitle")} <SpeakButton labelKey="attendance.face.page.subtitle" />
        </p>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <button
          type="button"
          className="replay-tour"
          onClick={() => setTourOpen(true)}
        >
          <HelpIcon />
          {t("tour.replay")}
        </button>
      </div>

      {/* Step-by-step progress indicator */}
      <FaceStepper current={step} />

      {/* Face AI Circuit Breaker & Warm-up Banners */}
      <FaceAiHealthBanners
        faceAiStatus={faceAiStatus}
        faceAiWarmingUp={faceAiWarmingUp}
        warmingUpCountdown={warmingUpCountdown}
        checkingHealth={checkingHealth}
        onCheckHealth={checkFaceAiHealth}
        onSwitchToManual={() => navigate("/attendance")}
      />

      {/* Farm, Shed, Shift, Camera & GPS Status Controls */}
      <FaceAttendanceControls
        farms={farms}
        selectedFarmId={selectedFarmId}
        onSelectFarmId={setSelectedFarmId}
        sheds={sheds}
        selectedShedId={selectedShedId}
        onSelectShedId={setSelectedShedId}
        selectedShift={selectedShift}
        onSelectShift={setSelectedShift}
        facingMode={facingMode}
        onChangeFacingMode={(mode) => {
          setFacingMode(mode);
          if (cameraActive) {
            startCamera(mode);
          }
        }}
        locationStatus={locationStatus}
        hasValidLocation={hasValidLocation}
        isGpsLoading={isGpsLoading}
        onRequestGpsLocation={requestGpsLocation}
      />

      {/* Guidance Banners when Location is Blocked or Unavailable */}
      <GpsGuidanceBanners
        deviceLocationOff={deviceLocationOff}
        locationPermissionDenied={locationPermissionDenied}
        gpsTimedOut={gpsTimedOut}
        hasValidLocation={hasValidLocation}
        isIOS={isIOS}
        isGpsLoading={isGpsLoading}
        ipFallbackActive={ipFallbackActive}
        ipAddress={ipAddress}
        canUseFallback={canUseFallback}
        onRequestGpsLocation={requestGpsLocation}
        onUseFallback={useFallbackLocation}
      />

      {/* Camera Feed, Bounding Box Viewfinder & Capture Controls */}
      <FaceViewfinder
        cameraActive={cameraActive}
        facingMode={facingMode}
        cameraError={cameraError}
        videoRef={videoRef}
        fileInputRef={fileInputRef}
        imagePreviewUrl={imagePreviewUrl}
        result={result}
        selections={selections}
        processing={processing}
        submitting={submitting}
        selectedFarmId={selectedFarmId}
        hasValidLocation={hasValidLocation}
        shiftAllowed={shiftCheck.allowed}
        confirmedCount={confirmedCount}
        onStartCamera={startCamera}
        onStopCamera={stopCamera}
        onToggleCamera={toggleCamera}
        onCaptureFrame={captureFrameAndProcess}
        onFileSelect={handleFileSelect}
        onSubmitAttendance={handleSubmitAttendance}
      />

      {/* Processing Statistics & Feedback Alerts */}
      <FaceAttendanceFeedback
        result={result}
        error={error}
        submitResult={submitResult}
        onNavigateToManual={() => navigate("/attendance")}
      />

      {/* Detected Faces Grid & Candidate Matching Cards */}
      {result && result.faces.length > 0 && (
        <div style={styles.facesGrid}>
          {result.faces.map((face) => (
            <FaceCard
              key={face.faceIndex}
              face={face}
              selection={selections.find((s) => s.faceIndex === face.faceIndex)}
              onSelect={handleSelectionChange}
            />
          ))}
        </div>
      )}

      {tourOpen ? (
        <TourOverlay
          steps={[
            { titleKey: "tour.faceIntroTitle", bodyKey: "tour.faceIntroBody" },
            {
              titleKey: "tour.faceScrollTitle",
              bodyKey: "tour.faceScrollBody",
              scrollHint: true,
            },
            ...(sheds.length === 1 && selectedShedId === sheds[0]?.id
              ? []
              : [
                  {
                    target: "[data-tour='face-shed']",
                    titleKey: "tour.faceShedTitle",
                    bodyKey: "tour.faceShedBody",
                    waitForChange: true,
                  },
                ]),
            {
              target: "[data-tour='face-camera']",
              titleKey: "tour.faceCameraTitle",
              bodyKey: "tour.faceCameraBody",
            },
            {
              target: "[data-tour='face-start']",
              titleKey: "tour.faceStartTitle",
              bodyKey: "tour.faceStartBody",
            },
            {
              target: "[data-tour='face-capture']",
              titleKey: "tour.faceCaptureTitle",
              bodyKey: "tour.faceCaptureBody",
            },
          ]}
          onComplete={() => {
            try {
              localStorage.setItem("poultryops_face_tour_seen", "1");
            } catch {
              // ignore
            }
            setTourOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
