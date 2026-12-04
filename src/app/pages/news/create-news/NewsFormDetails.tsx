//news/create-newsNewsFormDetails
import React, { useEffect, useRef, useState } from "react";
import { useFormik } from "formik";
import { useParams, useNavigate, useLocation } from "react-router";
import { toast } from "react-toastify";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import "react-toastify/dist/ReactToastify.css";

import {
  newsArticleSchema,
  newsArticleInitialValues,
  INewsArticlePayload,
} from "./CreateNewsFormDetails.ts";
import {
  Typography,
  FormControlLabel,
  Checkbox,
  Radio,
  RadioGroup,
  FormControl,
  Select,
  MenuItem,
} from "@mui/material";
import client from "../../../modules/service/network.ts";
import {
  getDrafts,
  saveDraft,
  updateDraft,
} from "../../../modules/service/draftTrashService";
import fileService, {
  uploadVideoAndThumbnail,
} from "../../../modules/service/fileservice.tsx";
import { KTIcon } from "../../../../_metronic/helpers";
import { uploadSizeLimit } from "../../../../utils/UploadSizeLimit.ts";
import { getCurrentUser } from "../../../modules/auth/session.ts";

interface IDistrict {
  name: string;
  id: string;
}

interface ICategory {
  id: number;
  label: string;
}

const getDraftsStorageKey = (): string => {
  const user = getCurrentUser();
  if (!user) return "news_drafts_anonymous";
  const identifier = user.username || "unknown";
  return `news_drafts_${identifier}`;
};

const NewsFormDetails: React.FC = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const draftId = queryParams.get("draftId");

  const [loading, setLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [tagInput, setTagInput] = useState("");

  const [initData, setInitData] = useState<INewsArticlePayload>(
    newsArticleInitialValues
  );
  const [selectedMediaType, setSelectedMediaType] = useState<"image" | "video">("image");
  const [selectedVideoInputType, setSelectedVideoInputType] = useState<
    "internal" | "external" | null
  >(null);
  const [sendNotification, setSendNotification] = useState(false);
  const [descriptionCharCount, setDescriptionCharCount] = useState(0);
  const [isTitleAndDescNull, setIsTitleAndDescNull] = useState(true);
  const [districts, setDistricts] = useState<IDistrict[]>([]);
  const [categories, setCategories] = useState<ICategory[]>([]);
  const [isDraftMode, setIsDraftMode] = useState(false);
  const quillRef = useRef<ReactQuill>(null);

  // Auto‑save state
  const [autoSaveDraftId, setAutoSaveDraftId] = useState<string | null>(null);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null);

  // Load districts & categories once
  useEffect(() => {
    client
      .get("/district")
      .then((response) => setDistricts(response.data))
      .catch(() => toast.error("Failed to fetch districts."));
    client
      .get("/news/category")
      .then((response) => setCategories(response.data))
      .catch(() => toast.error("Failed to fetch categories."));
  }, []);

  // Load data: existing News or MongoDB Draft
  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      if (id) {
        setLoading(true);
        try {
          const response = await client.get(`news/${id}`);
          if (cancelled) return;

          const data = response.data;
          if (!data.video) data.video = newsArticleInitialValues.video;
          setInitData(data);

          if (
            data.video &&
            (data.video?.internalFile?.video || data.video?.externalFile?.url)
          ) {
            setSelectedMediaType("video");
            if (data.video.internalFile?.video) setSelectedVideoInputType("internal");
            if (data.video.externalFile?.url) setSelectedVideoInputType("external");
          } else {
            setSelectedMediaType("image");
            setSelectedVideoInputType(null);
          }

          setIsDraftMode(false);
        } catch (error) {
          console.error("Error fetching news details:", error);
          if (!cancelled) toast.error("Failed to fetch news details.");
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      let targetDraftId = draftId;
      if (!targetDraftId) {
        targetDraftId = sessionStorage.getItem("editing_draft_id");
        if (targetDraftId) sessionStorage.removeItem("editing_draft_id");
      }

      if (!targetDraftId) {
        setInitData(newsArticleInitialValues);
        setSelectedMediaType("image");
        setSelectedVideoInputType(null);
        setIsDraftMode(false);
        setAutoSaveDraftId(null);
        return;
      }

      setLoading(true);
      try {
        const response = await getDrafts("news");
        const drafts = Array.isArray(response)
          ? response
          : Array.isArray(response?.content)
          ? response.content
          : Array.isArray(response?.data)
          ? response.data
          : [];

        const draft = drafts.find(
          (item: any) => String(item.id || item._id) === String(targetDraftId)
        );

        if (draft) {
          if (cancelled) return;
          const draftPayload: INewsArticlePayload = {
            title: draft.title || "",
            description: draft.description || "",
            bannerImage: draft.bannerImage || null,
            video: draft.video || null,
            tags: draft.tags || [],
            categoryType: draft.categoryType || "",
            district: draft.district || "",
          };

          setInitData(draftPayload);
          setAutoSaveDraftId(String(draft.id || draft._id));
          setIsDraftMode(true);

          if (
            draft.video &&
            (draft.video.internalFile?.video || draft.video.externalFile?.url)
          ) {
            setSelectedMediaType("video");
            if (draft.video.internalFile?.video) setSelectedVideoInputType("internal");
            if (draft.video.externalFile?.url) setSelectedVideoInputType("external");
          } else {
            setSelectedMediaType("image");
            setSelectedVideoInputType(null);
          }
        } else {
          // Keep older browser-only drafts accessible; they will be migrated
          // to MongoDB the next time the user saves them.
          const stored = localStorage.getItem(getDraftsStorageKey());
          const oldDrafts: any[] = stored ? JSON.parse(stored) : [];
          const oldDraft = oldDrafts.find(
            (item) => String(item.id) === String(targetDraftId)
          );

          if (!cancelled && oldDraft) {
            setInitData({
              title: oldDraft.title || "",
              description: oldDraft.description || "",
              bannerImage: oldDraft.bannerImage || null,
              video: oldDraft.video || null,
              tags: oldDraft.tags || [],
              categoryType: oldDraft.categoryType || "",
              district: oldDraft.district || "",
            });
            // A legacy draft ID is not a MongoDB ID. A new MongoDB Draft
            // will be created when the user next saves.
            setAutoSaveDraftId(null);
            setIsDraftMode(true);
            if (oldDraft.video?.internalFile?.video || oldDraft.video?.externalFile?.url) {
              setSelectedMediaType("video");
              setSelectedVideoInputType(
                oldDraft.video.internalFile?.video ? "internal" : "external"
              );
            } else {
              setSelectedMediaType("image");
              setSelectedVideoInputType(null);
            }
          } else if (!cancelled) {
            toast.error("Draft not found.");
            setIsDraftMode(false);
          }
        }
      } catch (error) {
        console.error("Failed to load News Drafts:", error);
        if (!cancelled) toast.error("Failed to load draft from server.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadData();
    return () => {
      cancelled = true;
    };
  }, [id, draftId]);

  // ========== Formik declaration (MUST be before auto‑save useEffect) ==========
  const formik = useFormik<INewsArticlePayload>({
    initialValues: initData,
    validationSchema: () => newsArticleSchema(quillRef, selectedMediaType),
    enableReinitialize: true,
    onSubmit: (values) => {
      // Clear auto-save timer
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current);
      }
      if (isDraftMode && draftId) {
        publishNews(values, draftId);
      } else if (id) {
        publishNews(values, undefined);
      } else {
        publishNews(values, undefined);
      }
    },
  });

  // ========== MongoDB Draft Auto-save ==========
  const autoSaveDraft = async (values: INewsArticlePayload) => {
    const currentUser = getCurrentUser();
    if (!currentUser) return;

    try {
      setIsAutoSaving(true);

      const payload = {
        ...values,
        title: values.title || "Untitled",
        storyCards: null,
      };

      let result: any;
      if (autoSaveDraftId && !autoSaveDraftId.startsWith("draft_")) {
        result = await updateDraft("news", autoSaveDraftId, payload);
      } else {
        result = await saveDraft("news", payload);
      }

      const savedId =
        result?.id ||
        result?._id ||
        result?.data?.id ||
        result?.data?._id;

      if (savedId) {
        setAutoSaveDraftId(String(savedId));
        setIsDraftMode(true);
      }

      toast.info("Draft auto-saved to server", {
        autoClose: 1000,
        hideProgressBar: true,
      });
    } catch (error: any) {
      console.error("News Draft auto-save failed:", error);
      if (error.response?.status === 401) {
        toast.error("Session expired. Please login again.");
        navigate("/login");
      } else {
        toast.error("Draft auto-save failed.");
      }
    } finally {
      setIsAutoSaving(false);
    }
  };

  // ========== Auto‑save useEffect (placed AFTER formik declaration) ==========
  useEffect(() => {
    // Only auto-save for new articles (no API id) and when not loading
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
    formik.values.tags,
    formik.values.categoryType,
    formik.values.district,
    id,
    loading,
  ]);

  // ========== Publish (API) ==========
  const publishNews = async (
    values: INewsArticlePayload,
    draftIdToDelete?: string
  ) => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);

    setLoading(true);

    try {
      const currentUser = getCurrentUser();

      if (!currentUser) {
        toast.error("Please login again");
        navigate("/login");
        return;
      }

      const payload: any = { ...values, storyCards: null };

      if (payload.title === "") payload.title = null;
      if (payload.description === "<p><br></p>") payload.description = null;
      if (payload.categoryType === "") payload.categoryType = null;
      if (payload.district === "") payload.district = null;

      let token = localStorage.getItem("token");
      const ktAuth = localStorage.getItem("kt-auth-react-v");

      if (!token && ktAuth) {
        try {
          const parsed = JSON.parse(ktAuth);
          token = parsed.api_token;
        } catch (e) {
          console.error("Could not read saved authentication token", e);
        }
      }

      if (!token) {
        toast.error("Authentication failed. Please login again.");
        navigate("/login");
        return;
      }

      // Use the existing MongoDB Draft ID. Never create a duplicate News record.
      const requestedDraftId =
        draftIdToDelete || autoSaveDraftId || draftId || "";

      const mongoDraftId =
        requestedDraftId && !requestedDraftId.startsWith("draft_")
          ? requestedDraftId
          : null;

      let response: any;
      let successMessage = "";

      if (id) {
        // Update an already-published News article.
        const notifyParam = sendNotification ? "notify=true" : "notify=false";

        response = await client.put(
          `/news/${id}?${notifyParam}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        successMessage = "News Article updated successfully!";
      } else if (mongoDraftId) {
        // Publish the existing MongoDB Draft and send notification when selected.
        const notifyParam = sendNotification ? "notify=true" : "notify=false";

        response = await client.put(
          `/content/news/drafts/${encodeURIComponent(mongoDraftId)}/publish?${notifyParam}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        successMessage = "News Draft published successfully!";
      } else {
        // Create a new News article only when this is not an existing Draft.
        const notifyParam = sendNotification ? "notify=true" : "notify=false";

        response = await client.post(
          `/news?${notifyParam}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        successMessage = "News Article created successfully!";
      }

      if (response.status >= 200 && response.status < 300) {
        toast.success(successMessage);

        // Keep legacy localStorage cleanup for old browser-only drafts.
        const legacyDraftIds = [
          draftIdToDelete,
          draftId,
        ].filter(
          (value): value is string =>
            Boolean(value) && value!.startsWith("draft_")
        );

        if (legacyDraftIds.length > 0) {
          const key = getDraftsStorageKey();
          const stored = localStorage.getItem(key);

          if (stored) {
            try {
              const drafts = JSON.parse(stored);
              if (Array.isArray(drafts)) {
                const updated = drafts.filter(
                  (item: any) => !legacyDraftIds.includes(item.id)
                );
                localStorage.setItem(key, JSON.stringify(updated));
              }
            } catch (storageError) {
              console.error("Legacy draft cleanup failed:", storageError);
            }
          }
        }

        navigate("/news");
      } else {
        toast.error("News publish operation failed.");
      }
    } catch (error: any) {
      console.error("News publish failed:", error);

      if (error.response?.status === 403) {
        toast.error("Permission denied.");
      } else if (error.response?.status === 401) {
        toast.error("Session expired. Please login again.");
        navigate("/login");
      } else if (error.response?.status === 404) {
        toast.error("Draft not found. Please refresh the Drafts page.");
      } else {
        toast.error(
          error.response?.data?.message ||
          "An error occurred while publishing News."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // ========== Manual Save Draft to MongoDB ==========
  const saveDraftLocally = async (values: INewsArticlePayload) => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);

    const currentUser = getCurrentUser();
    if (!currentUser) {
      toast.error("Please login to save drafts.");
      navigate("/login");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...values,
        title: values.title || "Untitled",
        storyCards: null,
      };

      // Prefer the MongoDB ID already loaded or created by auto-save.
      const targetId =
        autoSaveDraftId ||
        (draftId && !draftId.startsWith("draft_") ? draftId : null);

      let result: any;
      if (targetId) {
        result = await updateDraft("news", targetId, payload);
      } else {
        result = await saveDraft("news", payload);
      }

      const savedId =
        result?.id ||
        result?._id ||
        result?.data?.id ||
        result?.data?._id;

      if (savedId) setAutoSaveDraftId(String(savedId));

      setIsDraftMode(true);
      toast.success("News Draft saved to server successfully!");
      navigate("/news/drafts");
    } catch (error: any) {
      console.error("Manual News Draft save failed:", error);
      if (error.response?.status === 401) {
        toast.error("Session expired. Please login again.");
        navigate("/login");
      } else if (error.response?.status === 403) {
        toast.error("You do not have permission to save this draft.");
      } else {
        toast.error("Failed to save News Draft.");
      }
    } finally {
      setLoading(false);
    }
  };

  // ========== Handlers (unchanged) ==========
  const handleMediaTypeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const type = event.target.value as "image" | "video";
    setSelectedMediaType(type);
    if (type === "image") {
      formik.setFieldValue("video", null);
      formik.setFieldValue("bannerImage", initData.bannerImage || "");
      setSelectedVideoInputType(null);
    } else if (type === "video") {
      formik.setFieldValue("bannerImage", null);
      formik.setFieldValue("video", {
        internalFile: { video: null, thumbnail: null },
        externalFile: { url: null },
      });
      if (!selectedVideoInputType) setSelectedVideoInputType("internal");
    }
    setTimeout(() => formik.validateForm(), 0);
  };

  const handleVideoTypeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const type = event.target.value as "internal" | "external";
    setSelectedVideoInputType(type);
    const currentVideo = formik.values.video || {
      internalFile: { video: null, thumbnail: null },
      externalFile: { url: null },
    };
    if (type === "internal") {
      formik.setFieldValue("video", { ...currentVideo, externalFile: { url: null } });
    } else {
      formik.setFieldValue("video", {
        ...currentVideo,
        internalFile: { video: null, thumbnail: null },
      });
    }
  };

  const uploadBannerImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const file = e.target.files[0];
    setIsUploadingImage(true);
    try {
      const url = await fileService(file, "MEDIA_IMAGES");
      formik.setFieldValue("bannerImage", url);
      formik.setFieldValue("video", null);
      toast.success("Image uploaded successfully!");
      setTimeout(() => formik.validateForm(), 0);
    } catch {
      toast.error("Image upload failed.");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const uploadVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const file = e.target.files[0];
    if (!uploadSizeLimit(file.size)) return;
    setIsUploadingVideo(true);
    try {
      const res = await uploadVideoAndThumbnail({
        file,
        videoPath: "MEDIA_VIDEOS",
        thumbnailPath: "MEDIA_IMAGES",
      });
      const currentVideo = formik.values.video || {
        internalFile: { video: null, thumbnail: null },
        externalFile: { url: null },
      };
      await formik.setFieldValue("video", {
        ...currentVideo,
        internalFile: { video: res.video.url, thumbnail: res.thumbnail.url },
        externalFile: null,
      });
      toast.success("Video uploaded successfully!");
      setTimeout(() => {
        formik.validateForm();
        formik.setFieldTouched("video", true);
      }, 100);
    } catch (error) {
      console.error("Video upload error:", error);
      toast.error("Video upload failed.");
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const removeHashtagLinks = (embedCode: string): string => {
    if (!embedCode) return embedCode;
    let cleanedCode = embedCode.replace(
      /<a\s+href=["'][^"']*(?:hashtag|hash)[^"']*["'][^>]*>#\w+<\/a>\s*/gi,
      ""
    );
    cleanedCode = cleanedCode.replace(/\s{2,}/g, " ");
    return cleanedCode;
  };

  const handleExternalUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawUrl = e.target.value;
    const url = removeHashtagLinks(rawUrl);
    const currentVideo = formik.values.video || {
      internalFile: { video: null, thumbnail: null },
      externalFile: { url: null },
    };
    formik.setFieldValue("video", {
      ...currentVideo,
      externalFile: { url: url || null },
      internalFile: null,
    });
    setTimeout(() => formik.validateForm(), 0);
  };

  useEffect(() => {
    const title = formik.values.title;
    const description = formik.values.description;
    if (
      (title && title.trim() !== "") &&
      (description && description.trim() !== "" && description !== "<p><br></p>")
    ) {
      setIsTitleAndDescNull(false);
    } else {
      setIsTitleAndDescNull(true);
    }
  }, [formik.values.title, formik.values.description]);

  // ========== Render ==========
  return (
    <div className="card mb-5 mb-xl-10">
      <div className="card-header border-0">
        <h3 className="fw-bolder m-0 my-5">
          {id
            ? "Edit News Article"
            : isDraftMode
            ? "Edit Draft"
            : "Create News Article"}
          {isAutoSaving && (
            <span className="badge badge-light-primary ms-3">Auto-saving...</span>
          )}
        </h3>
      </div>
      <form onSubmit={formik.handleSubmit} noValidate className="form">
        <div className="card-body border-top p-9">
          {/* Title */}
          <div className="row mb-6">
            <label className="col-lg-4 col-form-label required fw-bold fs-6">Title</label>
            <div className="col-lg-8 fv-row">
              <input
                type="text"
                className="form-control form-control-lg form-control-solid"
                placeholder="Enter the news title..."
                {...formik.getFieldProps("title")}
              />
              <div className="d-flex justify-content-between">
                {formik.touched.title && formik.errors.title && (
                  <div className="fv-help-block text-danger">{formik.errors.title}</div>
                )}
                <div
                  className={`text-end ${
                    (formik.values.title?.length || 0) > 100 ? "text-danger" : "text-muted"
                  }`}
                >
                  {formik.values.title?.length || 0}/100
                </div>
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="row mb-6 my-5">
            <label className="col-lg-4 col-form-label required fw-bold fs-6">Description</label>
            <div className="col-lg-8 fv-row my-5">
              <ReactQuill
                ref={quillRef}
                theme="snow"
                value={formik.values.description || ""}
                onChange={(value) => {
                  formik.setFieldValue("description", value);
                  if (quillRef.current) {
                    const editor = quillRef.current.getEditor();
                    setDescriptionCharCount(editor.getText().trim().length);
                  }
                }}
                onBlur={() => formik.setFieldTouched("description", true)}
                style={{ height: "200px", marginBottom: "70px" }}
                placeholder="Enter the news description..."
              />
              <div className="d-flex justify-content-between">
                {formik.touched.description && formik.errors.description && (
                  <div className="fv-help-block text-danger">{formik.errors.description}</div>
                )}
                <div
                  className={`text-end ${
                    descriptionCharCount > 600 ? "text-danger" : "text-muted"
                  }`}
                >
                  {descriptionCharCount}/600
                </div>
              </div>
            </div>
          </div>

          {/* Category */}
          <div className="row mb-6">
            <label className="col-lg-4 col-form-label fw-bold fs-6">Category</label>
            <div className="col-lg-8 fv-row">
              <FormControl fullWidth>
                <Select
                  id="categoryType"
                  name="categoryType"
                  value={formik.values.categoryType || ""}
                  onChange={formik.handleChange}
                  fullWidth
                  displayEmpty
                >
                  <MenuItem value="" disabled>
                    Select Category
                  </MenuItem>
                  {categories.map((category) => (
                    <MenuItem key={category.id} value={category.label.toUpperCase()}>
                      {category.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </div>
          </div>

          {/* District */}
          <div className="row mb-6">
            <label className="col-lg-4 col-form-label fw-bold fs-6">District</label>
            <div className="col-lg-8 fv-row">
              <FormControl fullWidth>
                <Select
                  id="Select District"
                  name="district"
                  value={formik.values.district || ""}
                  onChange={formik.handleChange}
                  fullWidth
                  displayEmpty
                >
                  <MenuItem value="" disabled>
                    Select District
                  </MenuItem>
                  {districts.map((district) => (
                    <MenuItem key={district.id} value={district.name}>
                      {district.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </div>
          </div>

          {/* Tags */}
          <div className="row mb-6">
            <label className="col-lg-4 col-form-label fw-bold fs-6">Tags</label>
            <div className="col-lg-8 fv-row">
              <input
                type="text"
                className="form-control form-control-lg form-control-solid my-2 border-grey-500"
                placeholder="Enter tags and press enter to add..."
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const newTag = (e.target as HTMLInputElement).value.trim();
                    if (newTag) {
                      const current = formik.values.tags || [];
                      formik.setFieldValue("tags", [...current, newTag]);
                      setTagInput("");
                    }
                  }
                }}
              />
              <div className="mt-2">
                {formik.values.tags?.map((tag, i) => (
                  <span
                    key={i}
                    className="badge border border-dark px-2 py-1 me-2 mb-2"
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      const updated = formik.values.tags?.filter((_, idx) => idx !== i) || [];
                      formik.setFieldValue("tags", updated);
                    }}
                  >
                    {tag} ×
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Media Type Selector */}
          <div className="row mb-6 my-5">
            <label className="col-lg-4 col-form-label fw-bold fs-6">Select Media Type</label>
            <div className="col-lg-8">
              <RadioGroup
                row
                aria-label="mediaType"
                name="mediaType"
                value={selectedMediaType}
                onChange={handleMediaTypeChange}
              >
                <FormControlLabel value="image" control={<Radio />} label="Image" />
                <FormControlLabel value="video" control={<Radio />} label="Video" />
              </RadioGroup>
            </div>
          </div>

          {/* Image Upload */}
          {selectedMediaType === "image" && (
            <div className="row mb-6">
              <label className="col-lg-4 col-form-label required fw-bold fs-6">
                Upload Banner Image
              </label>
              <div className="col-lg-8 fv-row">
                <label htmlFor="image-upload" className="btn btn-light-primary me-5">
                  <KTIcon iconName="file-up" className="fs-2" />
                  {isUploadingImage
                    ? "Uploading..."
                    : formik.values.bannerImage
                    ? "Change Image"
                    : "Select Image"}
                </label>
                <input
                  id="image-upload"
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={uploadBannerImage}
                  disabled={isUploadingImage}
                />
                {formik.values.bannerImage && (
                  <div className="mt-3 symbol symbol-200px">
                    <img src={formik.values.bannerImage} alt="Banner Preview" />
                  </div>
                )}
                {formik.touched.bannerImage && formik.errors.bannerImage && (
                  <div className="fv-help-block text-danger mt-2">{formik.errors.bannerImage}</div>
                )}
              </div>
            </div>
          )}

          {/* Video Upload */}
          {selectedMediaType === "video" && (
            <>
              <div className="row mb-6">
                <label className="col-lg-4 col-form-label fw-bold fs-6">Video Source</label>
                <div className="col-lg-8">
                  <RadioGroup
                    row
                    aria-label="videoSource"
                    name="videoSource"
                    value={selectedVideoInputType}
                    onChange={handleVideoTypeChange}
                  >
                    <FormControlLabel value="internal" control={<Radio />} label="Upload Video" />
                    <FormControlLabel value="external" control={<Radio />} label="External URL" />
                  </RadioGroup>
                </div>
              </div>

              {selectedVideoInputType === "internal" && (
                <div className="row mb-6">
                  <label className="col-lg-4 col-form-label required fw-bold fs-6 mr-10">
                    Upload Video File
                  </label>
                  <div className="col-lg-8 fv-row">
                    <label htmlFor="video-upload" className="btn btn-light-primary me-5">
                      <KTIcon iconName="file-up" className="fs-2" />
                      {isUploadingVideo
                        ? "Uploading..."
                        : formik.values.video?.internalFile?.video
                        ? "Change Video"
                        : "Select Video"}
                    </label>
                    <input
                      id="video-upload"
                      type="file"
                      accept="video/*"
                      onChange={uploadVideo}
                      disabled={isUploadingVideo}
                      style={{ display: "none" }}
                    />
                    {formik.values.video?.internalFile?.thumbnail && (
                      <div className="mt-3 symbol symbol-200px">
                        <img
                          src={formik.values.video.internalFile.thumbnail}
                          alt="Video thumbnail"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedVideoInputType === "external" && (
                <div className="row mb-6">
                  <label className="col-lg-4 col-form-label required fw-bold fs-6">Video URL</label>
                  <div className="col-lg-8 fv-row">
                    <input
                      type="url"
                      className="form-control form-control-lg form-control-solid"
                      placeholder="https://"
                      value={formik.values.video?.externalFile?.url || ""}
                      onChange={handleExternalUrlChange}
                      onBlur={() => formik.setFieldTouched("video", true)}
                    />
                  </div>
                </div>
              )}
              {formik.touched.video && typeof formik.errors.video === "string" && (
                <div className="fv-help-block text-danger">{formik.errors.video}</div>
              )}
            </>
          )}

          {/* Send Notification */}
          <div className="mt-6 mb-6">
            <FormControlLabel
              control={
                <Checkbox
                  checked={sendNotification}
                  onChange={(e) => setSendNotification(e.target.checked)}
                  name="sendNotification"
                  color="primary"
                  disabled={isTitleAndDescNull || loading}
                />
              }
              label={
                <Typography variant="body1" sx={{ fontWeight: 600, fontSize: "1.075rem" }}>
                  Send Notification
                </Typography>
              }
            />
            <Typography variant="caption" color="text.secondary" display="block" sx={{ ml: 4 }}>
              Check this to send push notifications to users when the story is{" "}
              {id ? "updated" : "published"}.
            </Typography>
          </div>
        </div>

        <div
          className="card-footer d-flex justify-content-end py-6 px-9"
          style={{ position: "sticky", bottom: 0, background: "white", zIndex: 100 }}
        >
          <button className="btn me-4" type="button" onClick={() => navigate("/dashboard")}>
            Cancel
          </button>
          {(isDraftMode || (!id && !draftId)) && (
            <button
              type="button"
              className="btn btn-secondary me-4"
              disabled={loading}
              onClick={() => saveDraftLocally(formik.values)}
            >
              Save Draft
            </button>
          )}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !formik.isValid}
          >
            {!loading ? (isDraftMode ? "Publish" : "Save") : "Please wait..."}
            {loading && <span className="spinner-border spinner-border-sm align-middle ms-2"></span>}
          </button>
        </div>
      </form>
    </div>
  );
};

export { NewsFormDetails };
