//AddPost.tsx
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import { useFormik } from "formik";
import { toast } from "react-toastify";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { KTIcon } from "../../../_metronic/helpers";
import { uploadFile, uploadVideoAndThumbnail } from "../../modules/service/fileservice";
import { createPostSchema, initPostVal, IPost } from "./post";
import { createOrUpdatePost, usePost } from "./post-controller";
import "./style.css";
import { maxCharForTextInput, maxCharForDescription } from "./post";
import { uploadSizeLimit } from "../../../utils/UploadSizeLimit";
import CancelButton from "../../common/cancelButton";
// MUI components for notification checkbox
import { Typography, FormControlLabel, Checkbox } from "@mui/material";
import { getCurrentUser } from "../../modules/auth/session.ts";
import client from "../../modules/service/network";
import { getDrafts, saveDraft, updateDraft } from "../../modules/service/draftTrashService";

// ✅ Helper to get user‑specific drafts storage key for POSTS
const getPostDraftsStorageKey = (): string => {
  const user = getCurrentUser();
  if (!user) return "post_drafts_anonymous";
  const identifier = user.username || "unknown";
  return `post_drafts_${identifier}`;
};

const isMongoDraftId = (value: string | null | undefined): value is string =>
  !!value && /^[a-f0-9]{24}$/i.test(value);

export const AddPost = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const draftId = queryParams.get("draftId");

  const quillRef = useRef<ReactQuill>(null);

  const [loading, setLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [selectedMediaType, setSelectedMediaType] = useState<"image" | "video">("image");
  const [selectedVideoInputType, setSelectedVideoInputType] = useState<"internal" | "external" | null>(null);
  const [descriptionCharCount, setDescriptionCharCount] = useState(0);
  const [sendNotification, setSendNotification] = useState(false);
  const [initData, setInitData] = useState<IPost>(initPostVal);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [isDraftMode, setIsDraftMode] = useState(false);
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);

  // 🆕 Auto‑save state
  const [autoSaveDraftId, setAutoSaveDraftId] = useState<string | null>(null);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null);

  // ========== API post editing (id) ==========
  const { post: apiPost, isLoading: apiLoading } = usePost(id ?? "", () => {});
  useEffect(() => {
    if (id && apiPost) {
      setInitData(apiPost);
      setIsDraftMode(false);
      setCurrentDraftId(null);
      setAutoSaveDraftId(null);
      if (apiPost.video?.internalFile?.video || apiPost.video?.externalFile?.url) {
        setSelectedMediaType("video");
        setSelectedVideoInputType(apiPost.video.internalFile?.video ? "internal" : "external");
      } else {
        setSelectedMediaType("image");
        setSelectedVideoInputType(null);
      }
      setIsInitialLoad(false);
    }
  }, [id, apiPost]);

  // ========== Load MongoDB Draft first; retain legacy localStorage fallback ==========
  useEffect(() => {
    let cancelled = false;

    const loadDraft = async () => {
      if (id) return;

      if (!draftId) {
        setInitData(initPostVal);
        setIsDraftMode(false);
        setCurrentDraftId(null);
        setAutoSaveDraftId(null);
        setSelectedMediaType("image");
        return;
      }

      try {
        const response = await getDrafts("post");
        const rows = Array.isArray(response)
          ? response
          : Array.isArray(response?.content)
            ? response.content
            : Array.isArray(response?.data)
              ? response.data
              : [];

        const mongoDraft = rows.find(
          (item: any) => String(item.id || item._id) === draftId
        );

        if (mongoDraft) {
          if (cancelled) return;
          const normalized = { ...mongoDraft, id: mongoDraft.id || mongoDraft._id };
          setInitData({ ...initPostVal, ...normalized });
          setIsDraftMode(true);
          setCurrentDraftId(normalized.id);
          setAutoSaveDraftId(normalized.id);
          if (normalized.video?.internalFile?.video || normalized.video?.externalFile?.url) {
            setSelectedMediaType("video");
            setSelectedVideoInputType(
              normalized.video.internalFile?.video ? "internal" : "external"
            );
          } else {
            setSelectedMediaType("image");
            setSelectedVideoInputType(null);
          }
          setIsInitialLoad(false);
          return;
        }
      } catch (error) {
        console.error("Could not load Post Drafts from server:", error);
      }

      // Keep older localStorage drafts accessible.
      try {
        const stored = localStorage.getItem(getPostDraftsStorageKey());
        const drafts: any[] = stored ? JSON.parse(stored) : [];
        const localDraft = drafts.find((item) => item.id === draftId);

        if (cancelled) return;

        if (localDraft) {
          setInitData({ ...initPostVal, ...localDraft });
          setIsDraftMode(true);
          setCurrentDraftId(localDraft.id);
          setAutoSaveDraftId(null);
          if (localDraft.video?.internalFile?.video || localDraft.video?.externalFile?.url) {
            setSelectedMediaType("video");
            setSelectedVideoInputType(
              localDraft.video.internalFile?.video ? "internal" : "external"
            );
          } else {
            setSelectedMediaType("image");
            setSelectedVideoInputType(null);
          }
          setIsInitialLoad(false);
        } else {
          toast.error("Post Draft not found.");
          setInitData(initPostVal);
          setIsDraftMode(false);
          setCurrentDraftId(null);
          setAutoSaveDraftId(null);
        }
      } catch (error) {
        console.error("Legacy Post Draft loading failed:", error);
        if (!cancelled) toast.error("Unable to load this Post Draft.");
      }
    };

    loadDraft();
    return () => { cancelled = true; };
  }, [id, draftId]);

  // Quill editor setup (unchanged)
  useEffect(() => {
    if (quillRef.current) {
      const editor = quillRef.current.getEditor();
      const Delta = (editor.constructor as any).import('delta');
      
      editor.clipboard.addMatcher(Node.ELEMENT_NODE, (node, delta) => {
        if (delta?.ops) {
          delta.ops = delta.ops.filter(op => {
            if (op.insert && typeof op.insert === 'object') return false;
            if (op.attributes) {
              delete op.attributes.color;
              delete op.attributes.background;
              delete op.attributes.code;
              delete op.attributes["code-block"];
            }
            return true;
          });
        }
        return delta;
      });

      ['PRE', 'IMG', 'IFRAME', 'VIDEO', 'EMBED', 'CODE'].forEach(tag => {
        editor.clipboard.addMatcher(tag, (node) => 
          tag === 'CODE' ? new Delta().insert(node.textContent || '') : new Delta()
        );
      });
    }
  }, []);

  // ========== MongoDB auto-save ==========
  const autoSaveDraft = async (values: IPost) => {
    if (!getCurrentUser()) return;

    setIsAutoSaving(true);
    try {
      const targetId = isMongoDraftId(autoSaveDraftId)
        ? autoSaveDraftId
        : isMongoDraftId(currentDraftId)
          ? currentDraftId
          : null;

      const response = targetId
        ? await updateDraft("post", targetId, values as any)
        : await saveDraft("post", values as any);

      const savedId = response?.id || response?._id;
      if (savedId) {
        setAutoSaveDraftId(String(savedId));
        setCurrentDraftId(String(savedId));
        setIsDraftMode(true);
      }
    } catch (error) {
      console.error("Post Draft auto-save failed:", error);
      toast.error("Post Draft auto-save failed. Please check your connection.");
    } finally {
      setIsAutoSaving(false);
    }
  };

  // ========== Formik declaration (must be before auto‑save useEffect) ==========
  const formik = useFormik<IPost>({
    initialValues: initData,
    validationSchema: createPostSchema,
    validateOnMount: true,
    enableReinitialize: true,
    onSubmit: (values) => {
      // Clear auto-save timer
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current);
      }
      if (isDraftMode && currentDraftId) {
        publishPost(values, currentDraftId);
      } else if (id) {
        publishPost(values, null);
      } else {
        publishPost(values, null);
      }
    },
  });

  // 🆕 Auto‑save useEffect – watches formik.values
  useEffect(() => {
    // Only auto-save for new posts (no API id) and when not loading
    if (id || loading) return;

    // Clear previous timer
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }

    // Check if form has meaningful data
    const hasData =
      (formik.values.title && formik.values.title.trim() !== "") ||
      (formik.values.description &&
        formik.values.description.trim() !== "" &&
        formik.values.description !== "<p><br></p>") ||
      formik.values.bannerImage ||
      (formik.values.video &&
        (formik.values.video.internalFile?.video ||
          formik.values.video.externalFile?.url));

    if (!hasData) return;

    // Set timer to save after 2 seconds of inactivity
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
    formik.values.description,
    formik.values.bannerImage,
    formik.values.video,
    id,
    loading,
  ]);

  // ========== Save Post Draft to MongoDB ==========
  const savePostDraftLocally = async (values: IPost) => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);

    setLoading(true);
    try {
      const targetId = isMongoDraftId(currentDraftId)
        ? currentDraftId
        : isMongoDraftId(autoSaveDraftId)
          ? autoSaveDraftId
          : null;

      const response = targetId
        ? await updateDraft("post", targetId, values as any)
        : await saveDraft("post", values as any);

      const savedId = response?.id || response?._id;
      if (!savedId) {
        throw new Error("Server did not return the Post Draft ID");
      }

      setCurrentDraftId(String(savedId));
      setAutoSaveDraftId(String(savedId));
      setIsDraftMode(true);
      toast.success(targetId ? "Post Draft updated on server!" : "Post Draft saved to server!");
      navigate("/post/drafts");
    } catch (error) {
      console.error("Post Draft save failed:", error);
      toast.error("Failed to save Post Draft to server.");
    } finally {
      setLoading(false);
    }
  };

  // ========== Publish Post Draft or create/update a normal Post ==========
  const publishPost = async (values: IPost, draftIdToDelete?: string | null) => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);

    setLoading(true);
    const sanitizedValues = {
      ...values,
      title: stripHTMLTags(values.title),
    };

    const targetDraftId = isMongoDraftId(draftIdToDelete)
      ? draftIdToDelete
      : isMongoDraftId(currentDraftId)
        ? currentDraftId
        : isMongoDraftId(autoSaveDraftId)
          ? autoSaveDraftId
          : null;

    // Publishing a MongoDB Draft updates the same MongoDB record and keeps its ID.
    if (targetDraftId) {
      try {
        await client.put(
          `/content/post/drafts/${encodeURIComponent(targetDraftId)}/publish?notify=${sendNotification ? "true" : "false"}`,
          sanitizedValues
        );

        toast.success("Post Draft published successfully!");

        const key = getPostDraftsStorageKey();
        const stored = localStorage.getItem(key);
        if (stored) {
          const oldDrafts = JSON.parse(stored);
          const remaining = oldDrafts.filter(
            (item: any) => item.id !== draftIdToDelete
          );
          localStorage.setItem(key, JSON.stringify(remaining));
        }

        navigate("/posts");
      } catch (error: any) {
        console.error("Post Draft publish failed:", error);
        toast.error(
          error?.response?.data?.message || "Failed to publish Post Draft."
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    // Legacy localStorage Draft: migrate it to MongoDB, then publish that same server record.
    if (isDraftMode) {
      try {
        const response = await saveDraft("post", sanitizedValues as any);
        const newDraftId = response?.id || response?._id;
        if (!newDraftId) throw new Error("Server did not return a Draft ID");

        await client.put(
          `/content/post/drafts/${encodeURIComponent(String(newDraftId))}/publish?notify=${sendNotification ? "true" : "false"}`,
          sanitizedValues
        );

        const key = getPostDraftsStorageKey();
        const stored = localStorage.getItem(key);
        if (stored) {
          const oldDrafts = JSON.parse(stored);
          localStorage.setItem(
            key,
            JSON.stringify(oldDrafts.filter((item: any) => item.id !== draftIdToDelete))
          );
        }

        toast.success("Post Draft published successfully!");
        navigate("/posts");
      } catch (error: any) {
        console.error("Legacy Post Draft migration/publish failed:", error);
        toast.error(
          error?.response?.data?.message || "Failed to publish Post Draft."
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    // Normal published Post create/update flow remains unchanged.
    const notifyParam = sendNotification ? "true" : "false";

    await createOrUpdatePost({
      values: sanitizedValues,
      id,
      notify: notifyParam,
      onSuccess: (responseData?: any) => {
        toast.success("Post saved!");
        const currentUser = getCurrentUser();
        const creator = currentUser?.username || "unknown";
        const postId = id || responseData?.id;

        if (postId) {
          const existing = localStorage.getItem("post_creators");
          const creators = existing ? JSON.parse(existing) : {};
          creators[postId] = creator;
          localStorage.setItem("post_creators", JSON.stringify(creators));
        }

        navigate("/posts");
      },
      onError: (err) => toast.error(err),
      onEnd: () => setLoading(false),
    });
  };

  const stripHTMLTags = (text: any) => {
    return text ? text.replace(/<\/?[^>]+(>|$)/g, "") : "";
  };

  // Handlers (unchanged)
  const handleMediaTypeChange = (type: "image" | "video") => {
    setSelectedMediaType(type);
    if (type === "image") {
      formik.setFieldValue("video", initPostVal.video);
      setSelectedVideoInputType(null);
    } else {
      formik.setFieldValue("bannerImage", null);
      setSelectedVideoInputType("internal");
    }
  };

  const handleVideoSourceChange = (type: "internal" | "external") => {
    setSelectedVideoInputType(type);
    if (type === "internal") {
      formik.setFieldValue("video.externalFile", initPostVal.video.externalFile);
    } else if (type === "external") {
      formik.setFieldValue("video.internalFile", initPostVal.video.internalFile);
    }
  };

  const uploadImage = async (e: any) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsUploadingImage(true);
    await uploadFile({
      file,
      type: "MEDIA_IMAGES",
      onSuccess: (res: any) => {
        formik.setFieldValue("bannerImage", res.url);
        formik.setFieldValue("video", initPostVal.video);
        setSelectedMediaType("image");
        toast.success("Image uploaded successfully!");
      },
      onError: (_, message) => toast.error(message || "Something went wrong!"),
    });
    setIsUploadingImage(false);
  };

  const uploadVideo = async (e: any) => {
    const file = e.target.files[0];
    if (!file || !uploadSizeLimit(file.size)) return;
    setIsUploadingVideo(true);
    await uploadVideoAndThumbnail({
      file,
      videoPath: "MEDIA_VIDEOS",
      thumbnailPath: "MEDIA_IMAGES",
      onSuccess: (res: any) => {
        formik.setFieldValue("video.internalFile", {
          video: res.video.url,
          thumbnail: res.thumbnail.url,
        });
        formik.setFieldValue("video.externalFile", null);
        formik.setFieldValue("bannerImage", null);
        setSelectedMediaType("video");
        setSelectedVideoInputType("internal");
        toast.success("Video uploaded successfully!");
      },
      onError: (_, message) => toast.error(message || "Something went wrong!"),
    });
    setIsUploadingVideo(false);
  };

  useEffect(() => {
    const charCount = stripHTMLTags(formik.values.description || "").length;
    setDescriptionCharCount(charCount);
  }, [formik.values.description]);

  // ========== Render ==========
  return (
    <>
      <div className="card mb-5 mb-xl-10 flexible-post-container">
        <div className="card-header border-0 cursor-pointer">
          <div className="card-title m-0">
            <h3 className="fw-bolder m-0">
              {id ? "Edit Post" : isDraftMode ? "Edit Post Draft" : "Add Post"}
              {isAutoSaving && (
                <span className="badge badge-light-primary ms-3">Auto-saving...</span>
              )}
            </h3>
          </div>
        </div>

        <form onSubmit={formik.handleSubmit} noValidate className="form d-flex flex-column h-100">
          <div className="card-body border-top p-9 post-form-scrollable">
            {/* Title */}
            <div className="row mb-6">
              <label className="col-lg-4 col-form-label required fw-bold fs-6">
                Title ({stripHTMLTags(formik.values.title).length}/{maxCharForTextInput})
              </label>
              <div className="col-lg-8 fv-row">
                <input
                  type="text"
                  className="form-control form-control-lg form-control-solid"
                  placeholder="Title"
                  maxLength={maxCharForTextInput}
                  {...formik.getFieldProps("title")}
                />
                {formik.touched?.title && formik.errors?.title && (
                  <div className="fv-plugins-message-container"><div className="fv-help-block">{formik.errors?.title}</div></div>
                )}
              </div>
            </div>

            {/* Media Type */}
            <div className="row mb-6">
              <label className="col-lg-4 col-form-label fw-bold fs-6">Select Media Type</label>
              <div className="col-lg-8 d-flex gap-3">
                <label>
                  <input type="radio" name="mediaType" value="image" checked={selectedMediaType === "image"} onChange={() => handleMediaTypeChange("image")}/> Banner Image
                </label>
                <label>
                  <input type="radio" name="mediaType" value="video" checked={selectedMediaType === "video"} onChange={() => handleMediaTypeChange("video")}/> Video
                </label>
              </div>
            </div>

            {/* Image Upload */}
            {selectedMediaType === "image" && (
              <div className="row mb-6">
                <label className="col-lg-4 col-form-label fw-bold fs-6">Upload Banner Image</label>
                <div className="col-lg-8 fv-row">
                  <label htmlFor="image-upload" className="btn btn-light-primary w-50 fs-6 p-5">
                    <KTIcon iconName="file-up" className="fs-2" />
                    {isUploadingImage ? "Uploading..." : formik.values.bannerImage ? "Re-Select Image" : "Select Image"}
                  </label>
                  <input id="image-upload" type="file" accept="image/*" style={{ display: "none" }} onChange={uploadImage} disabled={isUploadingImage} />
                  {formik.values.bannerImage && (<div className="mt-3"><img src={formik.values.bannerImage} width="200" alt="Banner" /></div>)}
                </div>
              </div>
            )}

            {/* Video Upload */}
            {selectedMediaType === "video" && (
              <>
                <div className="row mb-6">
                  <label className="col-lg-4 col-form-label fw-bold fs-6">Video Source</label>
                  <div className="col-lg-8 d-flex gap-3">
                    <label>
                      <input type="radio" name="videoSource" value="internal" checked={selectedVideoInputType === "internal"} onChange={() => handleVideoSourceChange("internal")} />
                      {" "} Upload Video
                    </label>
                    <label>
                      <input type="radio" name="videoSource" value="external" checked={selectedVideoInputType === "external"} onChange={() => handleVideoSourceChange("external")} />
                      {" "} External URL
                    </label>
                  </div>
                </div>

                {selectedVideoInputType === "internal" && (
                  <div className="row mb-6">
                    <label className="col-lg-4 col-form-label fw-bold fs-6">Upload Video</label>
                    <div className="col-lg-8 fv-row">
                      <label htmlFor="video-upload" className="btn btn-light-primary w-50 fs-6 p-5">
                        <KTIcon iconName="file-up" className="fs-2" />
                        {isUploadingVideo ? "Uploading..." : formik.values.video?.internalFile?.video ? "Re-Select Video" : "Select Video"}
                      </label>
                      <input id="video-upload" type="file" accept="video/*" onChange={uploadVideo} disabled={isUploadingVideo} style={{ display: "none" }} />
                      {formik.values.video?.internalFile?.thumbnail && (
                        <div className="mt-3">
                          <img src={formik.values.video.internalFile.thumbnail} width="200" alt="Video thumbnail" />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {selectedVideoInputType === "external" && (
                  <div className="row mb-6">
                    <label className="col-lg-4 col-form-label fw-bold fs-6">Video URL</label>
                    <div className="col-lg-8 fv-row">
                      <input
                        type="text"
                        className="form-control form-control-lg form-control-solid"
                        placeholder="https://"
                        {...formik.getFieldProps("video.externalFile.url")}
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Description */}
            <div className="row mb-6">
              <label className="col-lg-4 col-form-label fw-bold fs-6">Description</label>
              <div className="col-lg-8 fv-row">
                <ReactQuill
                  ref={quillRef}
                  theme="snow"
                  value={formik.values.description}
                  onChange={(value) => {
                    formik.setFieldTouched("description", true, false);
                    formik.setFieldValue("description", value, true);
                    const plainText = value.replace(/<\/?[^>]+(>|$)/g, "");
                    setDescriptionCharCount(plainText.trim().length);
                  }}
                  placeholder={`Enter description (Max ${maxCharForDescription} characters)`}
                  className="form-control form-control-lg form-control-solid"
                  modules={{
                    clipboard: {
                      matchVisual: false,
                    },
                  }}
                />
                <div className={`mt-2 ${descriptionCharCount > maxCharForDescription ? "text-danger" : "text-muted"}`}>
                  Characters: {descriptionCharCount} / {maxCharForDescription}
                </div>
                {formik.touched.description && formik.errors.description && (
                  <div className="fv-plugins-message-container"><div className="fv-help-block">{formik.errors.description}</div></div>
                )}
              </div>
            </div>

            {/* Send Notification */}
            <div className="mt-6 mb-6">
              <FormControlLabel
                control={
                  <Checkbox
                    checked={sendNotification}
                    onChange={(e) => setSendNotification(e.target.checked)}
                    name="sendNotification"
                    color="primary"
                  />
                }
                label={
                  <Typography variant="body1" sx={{ fontWeight: 600, fontSize: "1.075rem" }}>
                    Send Notification
                  </Typography>
                }
              />
              <Typography variant="caption" color="text.secondary" display="block" sx={{ ml: 4 }}>
                Check this to send push notifications to users when the post is {id ? "updated" : "published"}.
              </Typography>
            </div>
          </div>

          <div className="card-footer-button d-flex justify-content-end py-6 px-9">
            <CancelButton />
            {/* Save Draft button – only when not editing a published post */}
            {!id && (
              <button
                type="button"
                className="btn btn-secondary me-3"
                disabled={loading}
                onClick={() => savePostDraftLocally(formik.values)}
              >
                Save Draft
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!formik.isValid || loading || formik.isSubmitting}
            >
              {loading ? "Saving..." : id ? "Update Post" : isDraftMode ? "Publish" : "Add Post"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
};
