//AddPoll.tsx
/* eslint-disable @typescript-eslint/ban-ts-comment */
import { ErrorMessage, Field, FieldArray, Form, Formik } from "formik";
import { PageTitle } from "../../../_metronic/layout/core";
import { useEffect, useState, useRef } from "react";
import { IPoll, createPollSchema, initOption, initPoll, maxCharForTextInput } from "./poll";
import { createOrUpdatePoll, usePoll } from "./poll-controller";
import { toast } from "react-toastify";
import { KTIcon } from "../../../_metronic/helpers";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DemoContainer } from "@mui/x-date-pickers/internals/demo";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { useStyles } from "../matches/AddMatch";
import dayjs from "dayjs";
import { useThemeMode } from "../../../_metronic/partials/layout/theme-mode/ThemeModeProvider";
import { createTheme, ThemeProvider } from "@mui/material";
import { grey_02 } from "../../common/colors";
import './style.css';
import CancelButton from "../../common/cancelButton";
import { getCurrentUser } from "../../modules/auth/session.ts";
import client from "../../modules/service/network";
import {
  getDrafts,
  saveDraft,
  updateDraft,
} from "../../modules/service/draftTrashService";

// ✅ Helper to get user‑specific drafts storage key for POLLS
const getPollDraftsStorageKey = (): string => {
  const user = getCurrentUser();
  if (!user) return "poll_drafts_anonymous";
  const identifier = user.username || "unknown";
  return `poll_drafts_${identifier}`;
};

const isMongoDraftId = (value?: string | null): boolean =>
  !!value && /^[a-fA-F0-9]{24}$/.test(value);

const getServerDraftId = (value: any): string | null =>
  value?.id || value?._id || value?.data?.id || value?.data?._id || null;

const AddPoll = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const draftId = queryParams.get("draftId");

  const [initData, setInitData] = useState<IPoll>(initPoll);
  const [loading, setLoading] = useState(false);
  const classes = useStyles();
  const themeMode = useThemeMode();
  const [sendNotification, setSendNotification] = useState(false);
  const [systemMode, setSystemMode] = useState(
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
  const [isDraftMode, setIsDraftMode] = useState(false);
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);

  // 🆕 Auto‑save state
  const [autoSaveDraftId, setAutoSaveDraftId] = useState<string | null>(null);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null);

  // ========== Load API poll if id exists ==========
  const { quiz: apiPoll, isLoading: apiLoading } = usePoll(id ?? "", () => {});
  useEffect(() => {
    if (id && apiPoll) {
      setInitData(apiPoll);
      setIsDraftMode(false);
      setCurrentDraftId(null);
      setAutoSaveDraftId(null);
    }
  }, [id, apiPoll]);

  // Load MongoDB Draft first; retain localStorage fallback for old Drafts.
  useEffect(() => {
    let cancelled = false;

    const loadDraft = async () => {
      if (id) return;

      if (!draftId) {
        setInitData(initPoll);
        setIsDraftMode(false);
        setCurrentDraftId(null);
        setAutoSaveDraftId(null);
        return;
      }

      try {
        const response = await getDrafts("poll");
        const rows = Array.isArray(response)
          ? response
          : Array.isArray(response?.content)
          ? response.content
          : Array.isArray(response?.data)
          ? response.data
          : [];

        const found = rows.find(
          (item: any) => String(item.id || item._id) === draftId
        );

        if (found) {
          if (cancelled) return;
          const savedId = String(found.id || found._id);
          setInitData({ ...initPoll, ...found } as IPoll);
          setIsDraftMode(true);
          setCurrentDraftId(savedId);
          setAutoSaveDraftId(savedId);
          return;
        }
      } catch (error) {
        console.warn("Could not load Poll Drafts from server; checking legacy storage.", error);
      }

      // Legacy localStorage Draft fallback.
      try {
        const key = getPollDraftsStorageKey();
        const stored = localStorage.getItem(key);
        const drafts: any[] = stored ? JSON.parse(stored) : [];
        const found = drafts.find((item) => item.id === draftId);

        if (cancelled) return;

        if (found) {
          setInitData({ ...initPoll, ...found } as IPoll);
          setIsDraftMode(true);
          setCurrentDraftId(found.id);
          setAutoSaveDraftId(found.id);
        } else {
          toast.error("Poll Draft not found.");
          setInitData(initPoll);
          setIsDraftMode(false);
          setCurrentDraftId(null);
          setAutoSaveDraftId(null);
        }
      } catch (error) {
        console.error("Could not load legacy Poll Draft:", error);
        if (!cancelled) toast.error("Could not load Poll Draft.");
      }
    };

    loadDraft();
    return () => {
      cancelled = true;
    };
  }, [id, draftId]);

  // Save Poll Draft to MongoDB automatically.
  const autoSaveDraft = async (values: IPoll) => {
    const currentUser = getCurrentUser();
    if (!currentUser) return;

    setIsAutoSaving(true);

    try {
      const targetId = currentDraftId || autoSaveDraftId;
      const response =
        targetId && isMongoDraftId(targetId)
          ? await updateDraft("poll", targetId, values as any)
          : await saveDraft("poll", values as any);

      const savedId = getServerDraftId(response) || (
        targetId && isMongoDraftId(targetId) ? targetId : null
      );

      if (!savedId) {
        throw new Error("Server did not return the Poll Draft ID");
      }

      setCurrentDraftId(savedId);
      setAutoSaveDraftId(savedId);
      setIsDraftMode(true);

      toast.info("Poll Draft auto-saved to server", {
        autoClose: 1200,
        hideProgressBar: true,
      });
    } catch (error) {
      console.error("Poll Draft auto-save failed:", error);
      toast.error("Poll Draft auto-save failed.");
    } finally {
      window.setTimeout(() => setIsAutoSaving(false), 1000);
    }
  };

  // Manual Save Draft: save/update MongoDB record.
  const savePollDraftLocally = async (values: IPoll) => {
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }

    if (!getCurrentUser()) {
      toast.error("Please login to save a Poll Draft.");
      return;
    }

    setLoading(true);

    try {
      const targetId = currentDraftId || autoSaveDraftId;
      const response =
        targetId && isMongoDraftId(targetId)
          ? await updateDraft("poll", targetId, values as any)
          : await saveDraft("poll", values as any);

      const savedId = getServerDraftId(response) || (
        targetId && isMongoDraftId(targetId) ? targetId : null
      );

      if (!savedId) {
        throw new Error("Server did not return the Poll Draft ID");
      }

      setCurrentDraftId(savedId);
      setAutoSaveDraftId(savedId);
      setIsDraftMode(true);
      toast.success("Poll Draft saved to server successfully!");
      navigate("/poll/drafts");
    } catch (error) {
      console.error("Poll Draft save failed:", error);
      toast.error("Failed to save Poll Draft to server.");
    } finally {
      setLoading(false);
    }
  };

  // Publish an existing MongoDB Draft using its same ID.
  const publishPoll = async (values: IPoll, draftIdToPublish?: string | null) => {
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }

    setLoading(true);

    try {
      let serverDraftId = draftIdToPublish || currentDraftId || autoSaveDraftId;

      // Migrate an old localStorage Draft to MongoDB before publishing.
      if (serverDraftId && !isMongoDraftId(serverDraftId)) {
        const saved = await saveDraft("poll", values as any);
        serverDraftId = getServerDraftId(saved);
      }

      if (serverDraftId && isMongoDraftId(serverDraftId)) {
        await client.put(
          `/content/poll/drafts/${encodeURIComponent(serverDraftId)}/publish?notify=${sendNotification ? "true" : "false"}`,
          values
        );

        toast.success("Poll Draft published successfully!");
        navigate("/polls");
        return;
      }

      // Normal create/update flow for non-Draft Polls.
      await createOrUpdatePoll({
        values,
        id,
        notify: sendNotification,
        onSuccess: (responseData?: any) => {
          toast.success("Poll saved!");
          const currentUser = getCurrentUser();
          const creator = currentUser?.username || "unknown";
          const pollId = id || responseData?.id;

          if (pollId) {
            const existing = localStorage.getItem("poll_creators");
            const creators = existing ? JSON.parse(existing) : {};
            creators[pollId] = creator;
            localStorage.setItem("poll_creators", JSON.stringify(creators));
          }

          navigate("/polls");
        },
        onError: (message) => toast.error(message),
        onEnd: () => setLoading(false),
      });
      return;
    } catch (error) {
      console.error("Poll Draft publish failed:", error);
      toast.error("Poll Draft publish failed. Please check the backend publish endpoint.");
    } finally {
      setLoading(false);
    }
  };

  // Theme and calendar setup (unchanged)
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (e: any) => setSystemMode(e.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const createCalendarTheme = () => {
    if (themeMode.mode === "dark" || (themeMode.mode === "system" && systemMode)) {     
      return createTheme({
        components: {
          MuiMenuItem: { styleOverrides: { root: { "&:hover": { backgroundColor: "#1565c0" } } } },
          //@ts-ignore
          MuiPickersDay: { styleOverrides: { root: { color: 'white', '&:hover': { backgroundColor: '#1565c0' } } } },
          MuiSvgIcon: { styleOverrides: { root: { color: "white" } } },
          MuiIconButton: { styleOverrides: { root: { "&:hover": { backgroundColor: "#1565c0" } } } },
          MuiPaper: { styleOverrides: { root: { backgroundColor: grey_02, color: "white" } } },
          MuiTypography: { styleOverrides: { caption: { color: "white" } } },
          MuiInputBase: { styleOverrides: { input: { color: "#99A1B7" } } },
        },
      });
    }
    return createTheme({
      components: {
        MuiInputBase: { styleOverrides: { input: { color: "#99A1B7" } } },
      },
    });
  };

  const datePickerTheme = createCalendarTheme();

  // Cleanup on unmount
  useEffect(() => {
    return () => { setInitData(initPoll); };
  }, [id]);

  return (
    <>
      <PageTitle description="" breadcrumbs={[]}>
        {id ? "Edit Poll" : isDraftMode ? "Edit Poll Draft" : "Add Poll"}
      </PageTitle>
      <div className="card fullscreen-form-card">
        <div className="card-header border-0 cursor-pointer" role="button" data-bs-toggle="collapse" data-bs-target="#kt_account_profile_details" aria-expanded="true" aria-controls="kt_account_profile_details">
          <div className="card-title m-0">
            <h3 className="fw-bolder m-0">
              {id ? "Edit Poll" : isDraftMode ? "Edit Poll Draft" : "Create Poll"}
              {isAutoSaving && (
                <span className="badge badge-light-primary ms-3">Auto-saving...</span>
              )}
            </h3>
          </div>
        </div>

        <div className="collapse show" style={{ flex: 1, overflow: "hidden" }}>
          <Formik
            initialValues={initData}
            validationSchema={createPollSchema}
            validateOnMount={true}
            enableReinitialize={true}
            onSubmit={(values) => {
              // Clear auto-save timer
              if (autoSaveTimer.current) {
                clearTimeout(autoSaveTimer.current);
              }
              const draftToPublish = currentDraftId || autoSaveDraftId;
              if (!id && draftToPublish) {
                publishPoll(values, draftToPublish);
              } else {
                publishPoll(values, null);
              }
            }}
          >
            {(formik) => {
              const optionCount = formik.values.question.options.length;

              // 🆕 Auto‑save effect – inside Formik render to access formik.values
              useEffect(() => {
                // Only auto-save for new polls (no API id) and when not loading
                if (id || loading) return;

                // Clear previous timer
                if (autoSaveTimer.current) {
                  clearTimeout(autoSaveTimer.current);
                }

                // Check if form has meaningful data
                const hasData =
                  (formik.values.question.title && formik.values.question.title.trim() !== "") ||
                  (formik.values.question.options &&
                    formik.values.question.options.some((opt) => opt.label && opt.label.trim() !== "")) ||
                  formik.values.expiryDate;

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
                formik.values.question.title,
                formik.values.question.options,
                formik.values.expiryDate,
                id,
                loading,
              ]);

              return (
                <Form className="d-flex flex-column h-100">
                  <div className="card-body scrollable-form-body">
                    <div className="row mb-6">
                      <label className="col-lg-4 col-form-label required fw-bold fs-6">
                        Question ({formik.values.question.title.length}/{maxCharForTextInput})
                      </label>
                      <div className="col-lg-8 fv-row">
                        <Field
                          type="text"
                          className="form-control form-control-lg form-control-solid"
                          placeholder="Title"
                          maxLength={maxCharForTextInput}
                          {...formik.getFieldProps("question.title")}
                        />
                        {formik.touched.question?.title && formik.errors.question?.title && (
                          <div className="fv-plugins-message-container">
                            <div className="fv-help-block">{formik.errors.question.title}</div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Expiry Date */}
                    <div className="row mb-6">
                      <label className="col-lg-4 col-form-label required fw-bold fs-6">Expiry Date</label>
                      <div className="col-lg-8 fv-row">
                        <ThemeProvider theme={datePickerTheme}>
                          <LocalizationProvider dateAdapter={AdapterDayjs}>
                            <DemoContainer components={["DateTimePicker"]}>
                              <DateTimePicker
                                sx={{ p: "10px", border: "0px", outline: "none" }}
                                onChange={(date) => { formik.setFieldValue("expiryDate", date?.toISOString()); }}
                                value={dayjs(formik.values.expiryDate)}
                                format="DD MMM YYYY hh:mm A"
                                className={`form-control form-control-solid ${themeMode.mode === "dark" || (themeMode.mode === "system" && systemMode) ? classes.dark : classes.root}`}
                                slotProps={{
                                  textField: { placeholder: "Select expiry date and time", sx: { '::placeholder': { color: '#6c757d' } } }
                                }}
                              />
                            </DemoContainer>
                          </LocalizationProvider>
                        </ThemeProvider>
                        {formik.touched.expiryDate && formik.errors.expiryDate && (
                          <div className="fv-plugins-message-container"><div className="fv-help-block"><ErrorMessage name="expiryDate" /></div></div>
                        )}
                      </div>
                    </div>

                    <FieldArray name="question.options">
                      {({ remove, push }) => (
                        <div className="accordion" id="questionsAccordion">
                          <div className="row align-items-center mb-3">
                            <div className="d-flex justify-content-between align-items-center w-100">
                              <label className="col-form-label required fw-bold fs-6 mb-0">Options</label>
                              <button disabled={optionCount >= 5} type="button" className="btn btn-secondary" onClick={() => push(initOption)}>Add Option</button>
                            </div>
                            <div className="fv-plugins-message-container mt-2">
                              <div className="fv-help-block">
                                {typeof formik.errors.question?.options !== "object" && <ErrorMessage name="question.options" />}
                              </div>
                            </div>
                          </div>

                          {formik.values.question.options.map((option, index) => (
                            <div key={index} className="row align-items-center mb-3 px-4">
                              <label className="col-lg-4 col-form-label required fw-bold fs-6">Option {index + 1}</label>
                              <div className="col-lg-7 d-flex align-items-center gap-3">
                                <Field
                                  type="text"
                                  name={`question.options[${index}].label`}
                                  className="form-control form-control-lg form-control-solid"
                                  placeholder="Enter a label"
                                  maxLength={maxCharForTextInput}
                                />
                                <div className="d-flex justify-content-between">
                                  <small className="text-muted ms-auto">{formik.values.question.options[index].label.length}/{maxCharForTextInput}</small>
                                </div>
                                <button type="button" className="btn" onClick={() => remove(index)}>
                                  <KTIcon iconName={"trash"} className="text-danger fs-2" />
                                </button>
                              </div>
                              <div className="col-12 col-lg-8 offset-lg-4 mt-1">
                                <ErrorMessage name={`question.options[${index}].label`} component="div" className="fv-help-block text-danger" />
                              </div>
                            </div>
                          ))}
                          {optionCount === 5 && <p className="text-center text-danger mb-3">Maximum 5 Options allowed</p>}
                        </div>
                      )}
                    </FieldArray>

                    {/* Send Notification Checkbox */}
                    <div className="row mb-6">
                      <div className="col-lg-4"></div>
                      <div className="col-lg-8">
                        <label className="d-flex align-items-center gap-2">
                          <input type="checkbox" checked={sendNotification} onChange={(e) => setSendNotification(e.target.checked)} />
                          <span className="fw-bold">Send Notifications</span>
                        </label>
                        <small className="text-muted d-block">Check this to send push notifications to users when the poll is {id ? "updated" : "published"}.</small>
                      </div>
                    </div>
                  </div>

                  <div className="card-footer d-flex justify-content-end py-6 px-9">
                    <CancelButton />
                    {!id && (
                      <button type="button" className="btn btn-secondary me-3" disabled={loading} onClick={() => savePollDraftLocally(formik.values)}>
                        Save Draft
                      </button>
                    )}
                    <button type="submit" className="btn btn-primary" disabled={loading || !formik.isValid || Object.keys(formik.errors).length > 0}>
                      {!loading ? (id ? "Update" : isDraftMode ? "Publish" : "Save") : (
                        <span className="indicator-progress" style={{ display: "block" }}>Please wait...<span className="spinner-border spinner-border-sm align-middle ms-2"></span></span>
                      )}
                    </button>
                  </div>
                </Form>
              );
            }}
          </Formik>
        </div>
      </div>
    </>
  );
};

export default AddPoll;
