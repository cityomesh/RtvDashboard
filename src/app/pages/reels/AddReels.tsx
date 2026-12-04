
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
  createOrUpdateReels,
  createReelsSchema,
  initReelsVal,
} from "./reel";
import { useEffect, useState, useRef } from "react";
import { useFormik } from "formik";
import { toast } from "react-toastify";
import { PageTitle } from "../../../_metronic/layout/core";
import { KTIcon } from "../../../_metronic/helpers";
import { uploadVideoAndThumbnail } from "../../modules/service/fileservice";
import { IReels } from "./reel";
import { useReel } from "./reel-controller";
import { uploadSizeLimit } from "../../../utils/UploadSizeLimit";
import CancelButton from "../../common/cancelButton";
import "./style.css";
import {
  Radio,
  RadioGroup,
  FormControlLabel,
  Typography,
  Checkbox,
} from "@mui/material";
import { extractUrlFromTweetEmbed } from "./Utils";
import { getCurrentUser } from "../../modules/auth/session";
import {
  getDrafts,
  saveDraft,
  updateDraft,
} from "../../modules/service/draftTrashService";
import client from "../../modules/service/network";

const getReelDraftsStorageKey = (): string => {
  const user = getCurrentUser();
  if (!user) return "reel_drafts_anonymous";
  return `reel_drafts_${user.username || "unknown"}`;
};

const isMongoId = (id?: string | null) =>
  !!id && /^[a-fA-F0-9]{24}$/.test(id);

const getResponseRecord = (response: any) =>
  response?.data || response;

export const AddReels = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const queryParams = new URLSearchParams(location.search);
  const draftId = queryParams.get("draftId");

  const [initData, setInitData] = useState<IReels>(initReelsVal);
  const [loading, setLoading] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [selectedVideoInputType, setSelectedVideoInputType] =
    useState<"internal" | "external">();

  const [sendNotification, setSendNotification] = useState(false);
  const [isDraftMode, setIsDraftMode] = useState(false);
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);

  const [autoSaveDraftId, setAutoSaveDraftId] = useState<string | null>(null);
  const [isAutoSaving, setIsAutoSaving] = useState(false);

  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null);

  const { reel: apiReel } = useReel(id ?? "", () => {});

  // Load existing published Reel
  useEffect(() => {
    if (id && apiReel) {
      setInitData(apiReel);
      setIsDraftMode(false);
      setCurrentDraftId(null);
      setAutoSaveDraftId(null);

      setSelectedVideoInputType(
        apiReel.video?.externalFile?.url ? "external" : "internal"
      );
    }
  }, [id, apiReel]);

  // Load MongoDB Draft, with legacy localStorage fallback
  useEffect(() => {
    let cancelled = false;

    const loadDraft = async () => {
      try {
        const response: any = await getDrafts("reel");

        const records = Array.isArray(response)
          ? response
          : Array.isArray(response?.content)
          ? response.content
          : Array.isArray(response?.data)
          ? response.data
          : [];

        const draft = records.find(
          (item: any) =>
            String(item.id || item._id) === String(draftId)
        );

        if (draft) {
          if (cancelled) return;

          const normalized = {
            ...draft,
            id: draft.id || draft._id,
          };

          setInitData(normalized);
          setIsDraftMode(true);
          setCurrentDraftId(String(normalized.id));
          setAutoSaveDraftId(String(normalized.id));

          setSelectedVideoInputType(
            normalized.video?.externalFile?.url
              ? "external"
              : "internal"
          );

          return;
        }
      } catch (error) {
        console.error("MongoDB Reel Draft load error:", error);
      }

      // Old localStorage Draft fallback
      try {
        const stored = localStorage.getItem(getReelDraftsStorageKey());
        const drafts = stored ? JSON.parse(stored) : [];

        const legacyDraft = drafts.find(
          (item: any) => String(item.id) === String(draftId)
        );

        if (legacyDraft && !cancelled) {
          setInitData(legacyDraft);
          setIsDraftMode(true);
          setCurrentDraftId(legacyDraft.id);
          setAutoSaveDraftId(null);

          setSelectedVideoInputType(
            legacyDraft.video?.externalFile?.url
              ? "external"
              : "internal"
          );
        } else if (!cancelled) {
          toast.error("Reel Draft not found.");
        }
      } catch (error) {
        console.error("Legacy Reel Draft load error:", error);
        if (!cancelled) toast.error("Unable to load Reel Draft.");
      }
    };

    if (!id && draftId) {
      loadDraft();
    } else if (!id && !draftId) {
      setInitData(initReelsVal);
      setIsDraftMode(false);
      setCurrentDraftId(null);
      setAutoSaveDraftId(null);
      setSelectedVideoInputType("internal");
    }

    return () => {
      cancelled = true;
    };
  }, [id, draftId]);

  // Save or update Draft in MongoDB
  const saveReelDraftToServer = async (
    values: IReels,
    showToast: boolean
  ) => {
    const targetId = currentDraftId || autoSaveDraftId;

    let response: any;

    if (isMongoId(targetId)) {
      response = await updateDraft("reel", targetId!, values as any);
    } else {
      response = await saveDraft("reel", values as any);
    }

    const saved = getResponseRecord(response);
    const savedId = saved?.id || saved?._id || targetId;

    if (savedId) {
      setCurrentDraftId(String(savedId));
      setAutoSaveDraftId(String(savedId));
    }

    setIsDraftMode(true);

    if (showToast) {
      toast.success(
        isMongoId(targetId)
          ? "Reel Draft updated in server!"
          : "Reel Draft saved to server!"
      );
    }

    return savedId;
  };

  // Auto-save
  const autoSaveDraft = async (values: IReels) => {
    try {
      if (!getCurrentUser()) return;

      setIsAutoSaving(true);
      await saveReelDraftToServer(values, false);

      toast.info("Reel Draft auto-saved", {
        autoClose: 1000,
        hideProgressBar: true,
      });
    } catch (error) {
      console.error("Reel Draft auto-save failed:", error);
      toast.error("Reel Draft auto-save failed.");
    } finally {
      setIsAutoSaving(false);
    }
  };

  const formik = useFormik<IReels>({
    initialValues: initData,
    validationSchema: createReelsSchema,
    enableReinitialize: true,

    onSubmit: (values) => {
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current);
      }

      publishReel(
        values,
        currentDraftId || autoSaveDraftId
      );
    },
  });

  // Auto-save when title/video changes
  useEffect(() => {
    if (id || loading || !getCurrentUser()) return;

    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }

    const hasData =
      (formik.values.title && formik.values.title.trim() !== "") ||
      !!formik.values.video?.internalFile?.video ||
      !!formik.values.video?.externalFile?.url;

    if (!hasData) return;

    autoSaveTimer.current = setTimeout(() => {
      autoSaveDraft(formik.values);
    }, 2000);

    return () => {
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current);
      }
    };
  }, [
    formik.values.title,
    formik.values.video,
    id,
    loading,
  ]);

  // Manual Save Draft
  const saveReelDraftLocally = async (values: IReels) => {
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }

    try {
      if (!getCurrentUser()) {
        toast.error("Please login to save a Draft.");
        return;
      }

      await saveReelDraftToServer(values, true);
      navigate("/reels/drafts");
    } catch (error) {
      console.error("Manual Reel Draft save failed:", error);
      toast.error("Failed to save Reel Draft to server.");
    }
  };

  // Publish existing Draft or create/update a normal Reel
  const publishReel = async (
    values: IReels,
    draftIdToPublish?: string | null
  ) => {
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }

    setLoading(true);

    const submissionValues = JSON.parse(JSON.stringify(values));

    if (selectedVideoInputType === "internal") {
      if (submissionValues.video) {
        submissionValues.video.externalFile = null;
      }
    } else if (selectedVideoInputType === "external") {
      if (submissionValues.video) {
        submissionValues.video.internalFile = null;
      }
    }

    // MongoDB Draft publish: preserve the same Reel ID
    if (isDraftMode && isMongoId(draftIdToPublish)) {
      try {
        await client.put(
          `/content/reel/drafts/${encodeURIComponent(draftIdToPublish!)}/publish?notify=${sendNotification ? "true" : "false"}`,
          submissionValues
        );

        toast.success("Reel submitted for review successfully!");
        navigate("/reels");
      } catch (error: any) {
        console.error("Reel Draft publish failed:", error);

        toast.error(
          error?.response?.data?.message ||
            "Failed to submit Reel Draft."
        );
      } finally {
        setLoading(false);
      }

      return;
    }

    // Normal Reel Create / Update
    const notifyParam = sendNotification ? "true" : "false";

    await createOrUpdateReels({
      values: submissionValues,
      id,
      notify: notifyParam,

      onSuccess: (responseData?: any) => {
        try {
          console.log("========== CREATE REEL RESPONSE ==========");
          console.log("Raw response:", responseData);

          const currentUser = getCurrentUser();
          const creator = currentUser?.username || "unknown";

          let reelId: string | null = id || null;

          if (!reelId) {
            reelId =
              responseData?.id ||
              responseData?.data?.id ||
              responseData?.reel?.id ||
              responseData?.result?.id ||
              null;
          }

          if (reelId) {
            const existing = localStorage.getItem("reel_creators");
            const creators: Record<string, string> = existing
              ? JSON.parse(existing)
              : {};

            creators[reelId] = creator;
            localStorage.setItem(
              "reel_creators",
              JSON.stringify(creators)
            );
          }

          // Remove only legacy localStorage Drafts after normal publish
          const legacyIds = [
            draftIdToPublish,
            autoSaveDraftId,
          ].filter((item) => item && !isMongoId(item));

          if (legacyIds.length > 0) {
            const key = getReelDraftsStorageKey();
            const stored = localStorage.getItem(key);

            if (stored) {
              const drafts = JSON.parse(stored);
              localStorage.setItem(
                key,
                JSON.stringify(
                  drafts.filter(
                    (item: any) => !legacyIds.includes(item.id)
                  )
                )
              );
            }
          }

          toast.success(
            id
              ? "Reel updated successfully!"
              : "Reel created successfully!"
          );

          navigate("/reels");
        } catch (error) {
          console.error("Error after saving Reel:", error);
          toast.error("Error after saving Reel.");
        }
      },

      onError: (error) => toast.error(error),
      onEnd: () => setLoading(false),
    });
  };

  useEffect(() => {
    if (!id && !draftId && !apiReel) {
      setSelectedVideoInputType("internal");
    }
  }, [id, draftId, apiReel]);

  const handleVideoTypeChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const type = event.target.value as "internal" | "external";
    setSelectedVideoInputType(type);
  };

  const uploadVideo = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!event.target.files) return;

    const file = event.target.files[0];

    setSelectedVideoInputType("internal");

    if (!uploadSizeLimit(file.size)) return;

    setIsUploadingVideo(true);

    try {
      const response = await uploadVideoAndThumbnail({
        file,
        videoPath: "MEDIA_VIDEOS",
        thumbnailPath: "MEDIA_IMAGES",
      });

      await formik.setFieldValue("video", {
        ...formik.values.video,
        internalFile: {
          video: response.video.url,
          thumbnail: response.thumbnail.url,
        },
      });

      setSelectedVideoInputType("internal");
      toast.success("Video uploaded successfully!");

      setTimeout(() => formik.validateField("video"), 100);
    } catch (error) {
      console.error("Video upload error:", error);
      toast.error("Video upload failed.");
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const handleExternalUrlChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    let url = event.target.value;

    if (url.includes('<blockquote class="twitter-tweet">')) {
      const extractedUrl = extractUrlFromTweetEmbed(url);
      if (extractedUrl) url = extractedUrl;
    }

    setSelectedVideoInputType("external");

    formik.setFieldValue("video", {
      ...formik.values.video,
      externalFile: { url: url || null },
    });

    setTimeout(() => formik.validateField("video"), 100);
  };

  return (
    <>
      {id ? (
        <PageTitle description="" breadcrumbs={[]}>
          Edit Reels
        </PageTitle>
      ) : isDraftMode ? (
        <PageTitle description="" breadcrumbs={[]}>
          Edit Reel Draft
        </PageTitle>
      ) : (
        <PageTitle description="" breadcrumbs={[]}>
          Add Reels
        </PageTitle>
      )}

      <div className="card mb-5 mb-xl-10 flexible-reel-container">
        <div
          className="card-header border-0 cursor-pointer"
          role="button"
        >
          <div className="card-title m-0">
            <h3 className="fw-bolder m-0">
              {id
                ? "Update Reels"
                : isDraftMode
                ? "Edit Reel Draft"
                : "Create Reels"}

              {isAutoSaving && (
                <span className="badge badge-light-primary ms-3">
                  Auto-saving...
                </span>
              )}
            </h3>
          </div>
        </div>

        <form
          onSubmit={formik.handleSubmit}
          noValidate
          className="form d-flex flex-column h-100"
        >
          <div className="card-body border-top p-9 reel-form-scrollable">
            {/* Title */}
            <div className="row mb-6">
              <label className="col-lg-4 col-form-label required fw-bold fs-6">
                Title
              </label>

              <div className="col-lg-8 fv-row">
                <input
                  type="text"
                  className="form-control form-control-lg form-control-solid"
                  placeholder="Title"
                  {...formik.getFieldProps("title")}
                />

                <div className="char-count d-flex justify-content-between align-items-center">
                  {formik.touched.title && formik.errors.title ? (
                    <div className="fv-help-block error-message mb-0 me-2">
                      {formik.errors.title}
                    </div>
                  ) : (
                    <div></div>
                  )}

                  <div>{formik.values.title?.length || 0} / 30</div>
                </div>
              </div>
            </div>

            {/* Video Source */}
            <div className="row mb-6">
              <label className="col-lg-4 col-form-label fw-bold fs-6">
                Video Source
              </label>

              <div className="col-lg-8 d-flex align-items-center">
                <RadioGroup
                  row
                  value={selectedVideoInputType}
                  onChange={handleVideoTypeChange}
                >
                  <FormControlLabel
                    value="internal"
                    control={<Radio />}
                    label="Upload Video"
                    className="me-6"
                  />

                  <FormControlLabel
                    value="external"
                    control={<Radio />}
                    label="External URL"
                  />
                </RadioGroup>
              </div>
            </div>

            {/* Internal Video Upload */}
            {selectedVideoInputType === "internal" && (
              <div className="row mb-6">
                <label className="col-lg-4 col-form-label required fw-bold fs-6">
                  Upload Video
                </label>

                <div className="col-lg-8 fv-row">
                  <label
                    htmlFor="file-upload"
                    className="btn btn-sm btn-light-primary w-50 fs-6 p-5"
                  >
                    <KTIcon iconName="file-up" className="fs-2" />

                    {isUploadingVideo
                      ? "Uploading..."
                      : formik.values.video?.internalFile?.video
                      ? "Change Video"
                      : "Select Video"}
                  </label>

                  <input
                    id="file-upload"
                    type="file"
                    onChange={uploadVideo}
                    accept="video/*"
                    disabled={isUploadingVideo}
                    style={{ display: "none" }}
                  />

                  {formik.touched.video &&
                    (formik.errors.video as any)?.internalFile?.video && (
                      <div className="fv-help-block">
                        {
                          (formik.errors.video as any)?.internalFile
                            ?.video
                        }
                      </div>
                    )}

                  {formik.values.video?.internalFile?.thumbnail && (
                    <div className="mt-4">
                      <div className="symbol symbol-200px me-5">
                        <img
                          src={
                            formik.values.video.internalFile.thumbnail
                          }
                          alt="Thumbnail preview"
                          style={{
                            objectFit: "cover",
                            width: "100%",
                            maxWidth: 300,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* External Video URL */}
            {selectedVideoInputType === "external" && (
              <div className="row mb-6">
                <label className="col-lg-4 col-form-label required fw-bold fs-6">
                  External URL
                </label>

                <div className="col-lg-8 fv-row">
                  <input
                    type="text"
                    className="form-control form-control-lg form-control-solid"
                    placeholder="Enter external video URL"
                    value={
                      formik.values.video?.externalFile?.url || ""
                    }
                    onChange={handleExternalUrlChange}
                  />

                  {formik.touched.video &&
                    (formik.errors.video as any)?.externalFile?.url && (
                      <div className="fv-help-block">
                        {
                          (formik.errors.video as any)?.externalFile
                            ?.url
                        }
                      </div>
                    )}
                </div>
              </div>
            )}

            {/* Notification */}
            <div className="mt-6 mb-6">
              <FormControlLabel
                control={
                  <Checkbox
                    checked={sendNotification}
                    onChange={(event) =>
                      setSendNotification(event.target.checked)
                    }
                    name="sendNotification"
                    color="primary"
                  />
                }
                label={
                  <Typography
                    variant="body1"
                    sx={{ fontWeight: 600, fontSize: "1.075rem" }}
                  >
                    {id
                      ? "Send Notification on Update"
                      : "Send Notification on Publish"}
                  </Typography>
                }
              />

              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                sx={{ ml: 4 }}
              >
                Check this to send push notifications to users when the
                reel is {id ? "updated" : "published"}.
              </Typography>
            </div>
          </div>

          {/* Footer */}
          <div className="card-footer-button d-flex justify-content-end py-6 px-9 form-sticky-footer">
            <CancelButton />

            {!id && (
              <button
                type="button"
                className="btn btn-secondary me-3"
                disabled={loading || isUploadingVideo}
                onClick={() => saveReelDraftLocally(formik.values)}
              >
                Save Draft
              </button>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || isUploadingVideo}
            >
              {!loading
                ? id
                  ? "Update"
                  : isDraftMode
                  ? "Publish"
                  : "Save"
                : "Please wait..."}

              {loading && (
                <span className="spinner-border spinner-border-sm align-middle ms-2"></span>
              )}
            </button>
          </div>
        </form>
      </div>
    </>
  );
};
