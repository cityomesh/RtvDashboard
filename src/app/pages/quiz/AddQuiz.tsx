// /* eslint-disable @typescript-eslint/ban-ts-comment */
// import { PageTitle } from "../../../_metronic/layout/core";
// import { KTIcon } from "../../../_metronic/helpers";
// import React, { useEffect, useState } from "react";
// import { toast } from "react-toastify";
// import { useNavigate } from "react-router-dom";
// import { useParams, useLocation } from "react-router";
// import { useQuiz, createOrUpdateQuiz } from "./quiz-controller.ts";

// import {
//   ErrorMessage,
//   Formik,
//   Form,
//   Field,
//   FieldArray,
// } from "formik";
// import {
//   createQuizSchema,
//   initOptionVal,
//   initQuestionVal,
//   initQuizVal,
//   IQuiz,
// } from "./quiz.tsx";

// import "./style.css";
// import CancelButton from "../../common/cancelButton.tsx";

// // MUI components for notification checkbox
// import { Typography, FormControlLabel, Checkbox } from "@mui/material";
// import { getCurrentUser } from "../../modules/auth/session.ts";
import client from "../../modules/service/network.ts";
import {
  getDrafts,
  saveDraft,
  updateDraft,
} from "../../modules/service/draftTrashService";


// // ✅ Helper to get user‑specific drafts storage key
// const getQuizDraftsStorageKey = (): string => {
//   const user = getCurrentUser();
//   if (!user) return "quiz_drafts_anonymous";
//   const identifier = user.username || "unknown";
//   return `quiz_drafts_${identifier}`;
// };

// const AddQuiz = () => {
//   const { id } = useParams();
//   const location = useLocation();
//   const navigate = useNavigate();
//   const queryParams = new URLSearchParams(location.search);
//   const draftId = queryParams.get("draftId");

//   const [initData, setInitData] = useState<IQuiz>(initQuizVal);
//   const [loading, setLoading] = useState(false);
//   const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
//   const [sendNotification, setSendNotification] = useState(false);
//   const [isDraftMode, setIsDraftMode] = useState(false);
//   const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);

//   // ✅ Load API quiz if id exists (using useQuiz hook at top level)
//   const { quiz: apiQuiz, isLoading: apiLoading } = useQuiz(id ?? "", () => {});
//   useEffect(() => {
//     if (id && apiQuiz) {
//       setInitData(apiQuiz);
//       setIsDraftMode(false);
//       setCurrentDraftId(null);
//     }
//   }, [id, apiQuiz]);

//   // ✅ Load draft if draftId exists (and no id) – using user‑specific key
//   useEffect(() => {
//     if (!id && draftId) {
//       const key = getQuizDraftsStorageKey();
//       const stored = localStorage.getItem(key);
//       if (stored) {
//         const drafts: any[] = JSON.parse(stored);
//         const draft = drafts.find((d) => d.id === draftId);
//         if (draft) {
//           const draftData: IQuiz = {
//             questions: draft.questions,
//             status: draft.status,
//             rewardCoinsPerQuestion: draft.rewardCoinsPerQuestion,
//             quizType: draft.quizType || "",
//             updatedAt: draft.updatedAt,
//           };
//           setInitData(draftData);
//           setIsDraftMode(true);
//           setCurrentDraftId(draft.id);
//         } else {
//           setInitData(initQuizVal);
//           setIsDraftMode(false);
//           setCurrentDraftId(null);
//         }
//       }
//     } else if (!id && !draftId) {
//       // New quiz
//       setInitData(initQuizVal);
//       setIsDraftMode(false);
//       setCurrentDraftId(null);
//     }
//   }, [id, draftId]);

//   useEffect(() => {
//     if (!id && !draftId) {
//       setExpandedIndex(0);
//     }
//     return () => {
//       setInitData(initQuizVal);
//     };
//   }, [id, draftId]);

//   // ✅ Save draft to user‑specific localStorage (create or update)
//   const saveQuizDraftLocally = (values: IQuiz) => {
//     try {
//       const key = getQuizDraftsStorageKey();
//       let existingDrafts = localStorage.getItem(key);
//       let drafts: any[] = existingDrafts ? JSON.parse(existingDrafts) : [];

//       if (currentDraftId) {
//         // Update existing draft
//         const index = drafts.findIndex((d) => d.id === currentDraftId);
//         if (index !== -1) {
//           drafts[index] = {
//             ...drafts[index],
//             ...values,
//             updatedAt: new Date().toISOString(),
//           };
//           toast.success("Draft updated successfully!");
//         } else {
//           // Fallback: treat as new draft
//           setCurrentDraftId(null);
//         }
//       }

//       if (!currentDraftId) {
//         // Create new draft
//         const newDraftId = `quiz_draft_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
//         const newDraft = {
//           id: newDraftId,
//           ...values,
//           createdAt: new Date().toISOString(),
//           updatedAt: new Date().toISOString(),
//         };
//         drafts.push(newDraft);
//         toast.success("Draft saved locally!");
//         setCurrentDraftId(newDraftId);
//       }

//       localStorage.setItem(key, JSON.stringify(drafts));
//       navigate("/quiz/drafts");
//     } catch (error) {
//       console.error(error);
//       toast.error("Failed to save quiz draft.");
//     }
//   };

//   // Publish quiz (normal save) – calls API, then deletes draft from user‑specific storage if any
//   const publishQuiz = async (values: IQuiz, draftIdToDelete?: string | null) => {
//     setLoading(true);
//     const payload = {
//       ...values,
//       questions: values.questions.map((q) => ({
//         ...q,
//         options: q.options.map((opt) => ({
//           ...opt,
//           answered: opt.correctAnswer,
//         })),
//       })),
//     };

//     const notifyParam = sendNotification ? "true" : "false";

//     await createOrUpdateQuiz({
//       values: payload,
//       id,
//       notify: notifyParam,
//       onSuccess: (responseData?: any) => {
//         toast.success("Quiz Is Saved!");
//         const currentUser = getCurrentUser();
//         const creator = currentUser?.username || 'unknown';
//         let quizId = id;
//         if (!id && responseData?.id) {
//           quizId = responseData.id;
//         }
//         if (quizId) {
//           const existing = localStorage.getItem('quiz_creators');
//           const creators = existing ? JSON.parse(existing) : {};
//           creators[quizId] = creator;
//           localStorage.setItem('quiz_creators', JSON.stringify(creators));
//           console.log(`Stored quiz creator: ${quizId} -> ${creator}`);
//         }
//         // If we came from a draft, delete that draft from user‑specific localStorage
//         if (draftIdToDelete) {
//           const key = getQuizDraftsStorageKey();
//           const stored = localStorage.getItem(key);
//           if (stored) {
//             const drafts = JSON.parse(stored);
//             const updated = drafts.filter((d: any) => d.id !== draftIdToDelete);
//             localStorage.setItem(key, JSON.stringify(updated));
//           }
//         }
//         navigate("/quiz");
//       },
//       onError: (e) => {
//         console.error("API error:", e);
//         toast.error(e);
//       },
//       onEnd: () => {
//         console.log("API ended");
//         setLoading(false);
//       },
//     });
//   };

//   return (
//     <>
//       <div className="card mb-5 mb-xl-10">
//         <div
//           className="card-header border-0 cursor-pointer"
//           role="button"
//           data-bs-toggle="collapse"
//           data-bs-target="#kt_account_profile_details"
//           aria-expanded="true"
//           aria-controls="kt_account_profile_details"
//         >
//           {id ? (
//             <div className="card-title m-0">
//               <h3 className="fw-bolder m-0"> Edit Quiz</h3>
//             </div>
//           ) : isDraftMode ? (
//             <div className="card-title m-0">
//               <h3 className="fw-bolder m-0">Edit Quiz Draft</h3>
//             </div>
//           ) : (
//             <div className="card-title m-0">
//               <h3 className="fw-bolder m-0">Add Quiz</h3>
//             </div>
//           )}
//         </div>

//         <div id="kt_account_profile_details" className="collapse show">
//           <Formik
//             initialValues={initData}
//             validationSchema={createQuizSchema}
//             enableReinitialize={true}
//             onSubmit={(values) => {
//               if (isDraftMode && currentDraftId) {
//                 publishQuiz(values, currentDraftId);
//               } else if (id) {
//                 publishQuiz(values, null);
//               } else {
//                 publishQuiz(values, null);
//               }
//             }}
//           >
//             {(formik) => (
//               <Form>
//                 <div className="card-body border-top p-9 flexible-quiz-container">
//                   <div className="quiz-form-scrollable">
//                     <div className="row mb-6">
//                       <label className="col-lg-4 col-form-label required fw-bold fs-6">
//                         Quiz Status
//                       </label>
//                       <div className="col-lg-8 fv-row">
//                         <select
//                           className="form-select form-select-lg form-select-solid"
//                           {...formik.getFieldProps("status")}
//                         >
//                           <option value="">Select status</option>
//                           <option value="ACTIVE">Live Now</option>
//                           <option value="INACTIVE">Save In Draft</option>
//                         </select>
//                         <div className="fv-plugins-message-container">
//                           <div className="fv-help-block">
//                             <ErrorMessage name="status" />
//                           </div>
//                         </div>
//                       </div>
//                     </div>

//                     <div className="row mb-6">
//                       <label className="col-lg-4 col-form-label required fw-bold fs-6">
//                         Reward coins per question
//                       </label>
//                       <div className="col-lg-8 fv-row">
//                         <input
//                           type="number"
//                           className="form-control form-control-lg form-control-solid"
//                           placeholder="Reward coins per question"
//                           {...formik.getFieldProps("rewardCoinsPerQuestion")}
//                         />
//                         <div className="fv-plugins-message-container">
//                           <div className="fv-help-block">
//                             <ErrorMessage name="rewardCoinsPerQuestion" />
//                           </div>
//                         </div>
//                       </div>
//                     </div>

//                     <FieldArray name="questions">
//                       {({ remove, push }) => (
//                         <div className="accordion" id="questionsAccordion">
//                           <div className="row">
//                             <label className="col-lg-4 col-form-label required fw-bold fs-6">
//                               Questions
//                             </label>
//                             <div className="col-lg-4 fv-plugins-message-container">
//                               <div className="fv-help-block">
//                                 {typeof formik.errors.questions !== "object" && (
//                                   <ErrorMessage name="questions" />
//                                 )}
//                               </div>
//                             </div>
//                             <div
//                               className="col-lg-4"
//                               style={{
//                                 display: "flex",
//                                 justifyContent: "flex-end",
//                                 marginBottom: "15px",
//                               }}
//                             >
//                               <button
//                                 type="button"
//                                 className="btn btn-success"
//                                 onClick={() => {
//                                   push(initQuestionVal);
//                                   setExpandedIndex(formik.values.questions.length);
//                                 }}
//                               >
//                                 Add Question
//                               </button>
//                               <br />
//                               <br />
//                             </div>
//                           </div>

//                           {formik.values.questions.map((question, index) => (
//                             <div
//                               key={index}
//                               style={{ borderRadius: "10px" }}
//                               className="accordion-item mb-6 light-container"
//                             >
//                               <h2 className="accordion-header" id={`heading${index}`}>
//                                 <button
//                                   style={{ borderRadius: "10px" }}
//                                   className={`question-container accordion-button ${
//                                     expandedIndex === index ? "" : "collapsed"
//                                   } light-container`}
//                                   type="button"
//                                   data-bs-toggle="collapse"
//                                   data-bs-target={`#collapse${index}`}
//                                   aria-expanded={expandedIndex === index ? "true" : "false"}
//                                   aria-controls={`collapse${index}`}
//                                   onClick={() =>
//                                     setExpandedIndex(expandedIndex === index ? null : index)
//                                   }
//                                 >
//                                   <label className="col-form-label fw-bold fs-6">
//                                     Question {index + 1}: {formik.values.questions[index].question}
//                                   </label>
//                                 </button>
//                               </h2>

//                               <div
//                                 id={`collapse${index}`}
//                                 className={`accordion-collapse collapse ${
//                                   expandedIndex === index ? "show" : ""
//                                 }`}
//                                 aria-labelledby={`heading${index}`}
//                                 data-bs-parent="#questionsAccordion"
//                               >
//                                 <div className="accordion-body px-2 py-4 px-md-4">
//                                   <div className="row mb-6 align-items-center">
//                                     <label className="col-lg-3 col-form-label required fw-bold fs-6">
//                                       Question{" "}
//                                       <span style={{ color: "#aaaaaa" }}>
//                                         ({question.question.length}/80)
//                                       </span>
//                                     </label>
//                                     <div className="col-lg-9 fv-row">
//                                       <div className="d-flex align-items-center">
//                                         <Field
//                                           type="text"
//                                           name={`questions[${index}].question`}
//                                           className="form-control form-control-lg form-control-solid me-3"
//                                           placeholder="Enter a question"
//                                           maxLength={80}
//                                           style={{ backgroundColor: "#f1f1f4 " }}
//                                         />
//                                         <button
//                                           type="button"
//                                           className="btn btn-bg-light"
//                                           onClick={() => remove(index)}
//                                         >
//                                           <KTIcon iconName={"trash"} className="text-danger fs-2" />
//                                         </button>
//                                       </div>
//                                       <div className="fv-plugins-message-container">
//                                         <div className="fv-help-block">
//                                           <ErrorMessage
//                                             name={`questions[${index}].question`}
//                                             component="div"
//                                             className="text-danger"
//                                           />
//                                         </div>
//                                       </div>
//                                     </div>
//                                   </div>

//                                   <FieldArray name={`questions[${index}].options`}>
//                                     {({ remove: removeOption, push: pushOption }) => (
//                                       <>
//                                         <div className="mb-4">
//                                           <label className="col-form-label required fw-bold fs-6">
//                                             Add Your options
//                                           </label>
//                                           <div className="fv-plugins-message-container">
//                                             <div className="fv-help-block">
//                                               {formik.errors.questions &&
//                                                 typeof formik.errors.questions[index] === "object" &&
//                                                 typeof (formik.errors.questions[index] as any).options !== "object" && (
//                                                   <ErrorMessage
//                                                     name={`questions[${index}].options`}
//                                                     component="div"
//                                                     className="text-danger"
//                                                   />
//                                                 )}
//                                             </div>
//                                           </div>
//                                         </div>

//                                         {question.options.map((option, optionIndex) => (
//                                           <div key={optionIndex} className="mb-4">
//                                             <div className="row g-1 align-items-center flex-nowrap option-row">
//                                               <div className="col-auto">
//                                                 <Field
//                                                   type="radio"
//                                                   className="form-check-input"
//                                                   name={`questions[${index}].selectedCorrectAnswer`}
//                                                   value={String(optionIndex)}
//                                                   checked={option.correctAnswer}
//                                                   onChange={() => {
//                                                     question.options.forEach((_, idx) => {
//                                                       formik.setFieldValue(
//                                                         `questions[${index}].options[${idx}].correctAnswer`,
//                                                         false
//                                                       );
//                                                     });
//                                                     formik.setFieldValue(
//                                                       `questions[${index}].options[${optionIndex}].correctAnswer`,
//                                                       true
//                                                     );
//                                                     formik.setFieldValue(
//                                                       `questions[${index}].selectedCorrectAnswer`,
//                                                       String(optionIndex)
//                                                     );
//                                                   }}
//                                                 />
//                                               </div>

//                                               <div className="col-auto">
//                                                 <label className="col-form-label required fw-bold fs-6 mb-0">
//                                                   {option.correctAnswer ? (
//                                                     <span className="text-success">Correct</span>
//                                                   ) : (
//                                                     `Option ${optionIndex + 1}`
//                                                   )}
//                                                 </label>
//                                               </div>

//                                               <div className="col">
//                                                 <Field
//                                                   type="text"
//                                                   name={`questions[${index}].options[${optionIndex}].label`}
//                                                   className="form-control form-control-lg form-control-solid"
//                                                   placeholder="Option text"
//                                                   maxLength={36}
//                                                   style={{ backgroundColor: "#f1f1f4 !important" }}
//                                                 />
//                                               </div>

//                                               <div className="col-auto">
//                                                 <button
//                                                   type="button"
//                                                   className="btn btn-bg-light"
//                                                   onClick={() => removeOption(optionIndex)}
//                                                 >
//                                                   <KTIcon
//                                                     iconName={"trash"}
//                                                     className="text-danger fs-2"
//                                                   />
//                                                 </button>
//                                               </div>
//                                             </div>

//                                             <div className="row g-1 flex-nowrap">
//                                               <div className="col-auto" style={{ visibility: "hidden" }}>
//                                                 <input type="radio" className="form-check-input" />
//                                               </div>
//                                               <div className="col-auto" style={{ visibility: "hidden" }}>
//                                                 <label className="col-form-label required fw-bold fs-6 mb-0">
//                                                   Option X
//                                                 </label>
//                                               </div>
//                                               <div className="col d-flex justify-content-between">
//                                                 <ErrorMessage
//                                                   name={`questions[${index}].options[${optionIndex}].label`}
//                                                   component="div"
//                                                   className="text-danger"
//                                                 />
//                                                 <div className="flex-grow-1"></div>
//                                                 <div className="form-text text-muted">
//                                                   {option.label.length}/36
//                                                 </div>
//                                               </div>
//                                               <div className="col-auto" style={{ visibility: "hidden" }}>
//                                                 <button type="button" className="btn btn-bg-light">
//                                                   <KTIcon iconName={"trash"} className="fs-2" />
//                                                 </button>
//                                               </div>
//                                             </div>
//                                           </div>
//                                         ))}

//                                         {question.options.length < 5 && (
//                                           <div className="d-flex justify-content-center mt-5">
//                                             <button
//                                               type="button"
//                                               style={{
//                                                 borderColor: "grey",
//                                                 borderWidth: "1px",
//                                                 borderStyle: "solid",
//                                               }}
//                                               className="btn light-container"
//                                               onClick={() => pushOption(initOptionVal)}
//                                             >
//                                               Add a new option
//                                             </button>
//                                           </div>
//                                         )}
//                                       </>
//                                     )}
//                                   </FieldArray>
//                                 </div>
//                               </div>
//                             </div>
//                           ))}
//                         </div>
//                       )}
//                     </FieldArray>

//                     {/* Send Notification Section */}
//                     <div className="mt-6 mb-6">
//                       <FormControlLabel
//                         control={
//                           <Checkbox
//                             checked={sendNotification}
//                             onChange={(e) => setSendNotification(e.target.checked)}
//                             name="sendNotification"
//                             color="primary"
//                           />
//                         }
//                         label={
//                           <Typography variant="body1" sx={{ fontWeight: 600, fontSize: "1.075rem" }}>
//                             Send Notification
//                           </Typography>
//                         }
//                       />
//                       <Typography variant="caption" color="text.secondary" display="block" sx={{ ml: 4 }}>
//                         Check this to send push notifications to users when the quiz is {id ? "updated" : "published"}.
//                       </Typography>
//                     </div>
//                   </div>
//                 </div>

//                 <div
//                   className="card-footer position-sticky d-flex justify-content-end py-6 px-1"
//                   style={{ marginRight: "20px" }}
//                 >
//                   <CancelButton />
//                   {/* Save Draft button - visible only when not editing a published quiz (id) */}
//                   {!id && (
//                     <button
//                       type="button"
//                       className="btn btn-secondary me-3"
//                       disabled={loading}
//                       onClick={() => saveQuizDraftLocally(formik.values)}
//                     >
//                       Save Draft
//                     </button>
//                   )}
//                   <button type="submit" className="btn btn-primary" disabled={loading}>
//                     {!loading ? (id ? "Update" : isDraftMode ? "Publish" : "Save") : "Please wait..."}
//                     {loading && (
//                       <span className="indicator-progress" style={{ display: "block" }}>
//                         Please wait...{" "}
//                         <span className="spinner-border spinner-border-sm align-middle ms-2"></span>
//                       </span>
//                     )}
//                   </button>
//                 </div>
//               </Form>
//             )}
//           </Formik>
//         </div>
//       </div>
//     </>
//   );
// };

// export default AddQuiz;




/* eslint-disable @typescript-eslint/ban-ts-comment */
import { PageTitle } from "../../../_metronic/layout/core";
import { KTIcon } from "../../../_metronic/helpers";
import React, { useEffect, useState, useRef } from "react";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { useParams, useLocation } from "react-router";
import { useQuiz, createOrUpdateQuiz } from "./quiz-controller.ts";

import {
  ErrorMessage,
  Formik,
  Form,
  Field,
  FieldArray,
} from "formik";
import {
  createQuizSchema,
  initOptionVal,
  initQuestionVal,
  initQuizVal,
  IQuiz,
} from "./quiz.tsx";

import "./style.css";
import CancelButton from "../../common/cancelButton.tsx";

// MUI components for notification checkbox
import { Typography, FormControlLabel, Checkbox } from "@mui/material";
import { getCurrentUser } from "../../modules/auth/session.ts";

// ✅ Helper to get user‑specific drafts storage key
const getQuizDraftsStorageKey = (): string => {
  const user = getCurrentUser();
  if (!user) return "quiz_drafts_anonymous";
  const identifier = user.username || "unknown";
  return `quiz_drafts_${identifier}`;
};

const AddQuiz = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const draftId = queryParams.get("draftId");

  const [initData, setInitData] = useState<IQuiz>(initQuizVal);
  const [loading, setLoading] = useState(false);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [sendNotification, setSendNotification] = useState(false);
  const [isDraftMode, setIsDraftMode] = useState(false);
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);

  // 🆕 Auto-save state
  const [autoSaveDraftId, setAutoSaveDraftId] = useState<string | null>(null);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null);

  // ✅ Load API quiz if id exists (using useQuiz hook at top level)
  const { quiz: apiQuiz, isLoading: apiLoading } = useQuiz(id ?? "", () => {});
  useEffect(() => {
    if (id && apiQuiz) {
      setInitData(apiQuiz);
      setIsDraftMode(false);
      setCurrentDraftId(null);
      setAutoSaveDraftId(null);
    }
  }, [id, apiQuiz]);

  // Load MongoDB Draft first; retain localStorage fallback for legacy drafts.
  useEffect(() => {
    if (id) return;

    if (!draftId) {
      setInitData(initQuizVal);
      setIsDraftMode(false);
      setCurrentDraftId(null);
      setAutoSaveDraftId(null);
      return;
    }

    let cancelled = false;

    const loadDraft = async () => {
      try {
        const result = await getDrafts("quiz");
        const drafts = Array.isArray(result)
          ? result
          : Array.isArray(result?.content)
          ? result.content
          : [];

        const draft = drafts.find(
          (item: any) => String(item.id || item._id) === draftId
        );

        if (draft) {
          if (!cancelled) {
            setInitData({
              questions: draft.questions || [],
              status: draft.status || "",
              rewardCoinsPerQuestion: draft.rewardCoinsPerQuestion ?? 0,
              quizType: draft.quizType || "",
              updatedAt: draft.updatedAt,
            });
            const savedId = String(draft.id || draft._id);
            setIsDraftMode(true);
            setCurrentDraftId(savedId);
            setAutoSaveDraftId(savedId);
          }
          return;
        }
      } catch (error) {
        console.error("MongoDB Quiz Draft load failed:", error);
      }

      // Preserve support for old localStorage Drafts.
      try {
        const key = getQuizDraftsStorageKey();
        const stored = localStorage.getItem(key);
        const drafts: any[] = stored ? JSON.parse(stored) : [];
        const draft = drafts.find((item) => item.id === draftId);

        if (draft && !cancelled) {
          setInitData({
            questions: draft.questions || [],
            status: draft.status || "",
            rewardCoinsPerQuestion: draft.rewardCoinsPerQuestion ?? 0,
            quizType: draft.quizType || "",
            updatedAt: draft.updatedAt,
          });
          setIsDraftMode(true);
          setCurrentDraftId(draft.id);
          setAutoSaveDraftId(null);
        } else if (!cancelled) {
          toast.error("Quiz Draft not found.");
        }
      } catch (error) {
        console.error("Legacy Quiz Draft load failed:", error);
        if (!cancelled) toast.error("Unable to load Quiz Draft.");
      }
    };

    loadDraft();
    return () => {
      cancelled = true;
    };
  }, [id, draftId]);

  useEffect(() => {
    if (!id && !draftId) {
      setExpandedIndex(0);
    }
    return () => {
      setInitData(initQuizVal);
    };
  }, [id, draftId]);

  // Auto-save Quiz Draft to MongoDB.
  const autoSaveDraft = async (values: IQuiz) => {
    if (isAutoSaving) return;

    try {
      setIsAutoSaving(true);

      const payload = {
        questions: values.questions || [],
        status: values.status || null,
        rewardCoinsPerQuestion: values.rewardCoinsPerQuestion,
      };

      const targetId = autoSaveDraftId || currentDraftId;
      const saved = targetId
        ? await updateDraft("quiz", targetId, payload)
        : await saveDraft("quiz", payload);

      const savedId = String(saved?.id || saved?._id || targetId || "");
      if (savedId) {
        setAutoSaveDraftId(savedId);
        setCurrentDraftId(savedId);
        setIsDraftMode(true);
      }
    } catch (error) {
      console.error("Quiz MongoDB auto-save failed:", error);
      toast.error("Quiz Draft auto-save failed.");
    } finally {
      setIsAutoSaving(false);
    }
  };

  // Save or update Quiz Draft in MongoDB.
  const saveQuizDraftLocally = async (values: IQuiz) => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);

    try {
      setLoading(true);

      const payload = {
        questions: values.questions || [],
        status: values.status || null,
        rewardCoinsPerQuestion: values.rewardCoinsPerQuestion,
      };

      const targetId = currentDraftId || autoSaveDraftId;
      const saved = targetId
        ? await updateDraft("quiz", targetId, payload)
        : await saveDraft("quiz", payload);

      const savedId = String(saved?.id || saved?._id || targetId || "");
      if (!savedId) throw new Error("Draft API did not return a Quiz ID.");

      setCurrentDraftId(savedId);
      setAutoSaveDraftId(savedId);
      setIsDraftMode(true);

      toast.success(targetId
        ? "Quiz Draft updated in server!"
        : "Quiz Draft saved to server!");
      navigate("/quiz/drafts");
    } catch (error) {
      console.error("Quiz Draft save failed:", error);
      toast.error("Failed to save Quiz Draft to server.");
    } finally {
      setLoading(false);
    }
  };

  // Publish quiz (normal save) – calls API, then deletes draft from user‑specific storage if any
  const publishQuiz = async (values: IQuiz, draftIdToDelete?: string | null) => {
    // Clear auto-save timer
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }

    setLoading(true);
    const payload = {
      ...values,
      questions: values.questions.map((q) => ({
        ...q,
        options: q.options.map((opt) => ({
          ...opt,
          answered: opt.correctAnswer,
        })),
      })),
    };

    // Publish MongoDB Draft using its existing ID; do not create a duplicate.
    if (draftIdToDelete && /^[a-f\\d]{24}$/i.test(draftIdToDelete)) {
      try {
        const response = await client.put(
          `/content/quiz/drafts/${encodeURIComponent(draftIdToDelete)}/publish?notify=${sendNotification ? "true" : "false"}`,
          payload
        );

        const publishedId = response.data?.id || draftIdToDelete;
        const currentUser = getCurrentUser();
        const creator = currentUser?.username || "unknown";
        const existing = localStorage.getItem("quiz_creators");
        const creators = existing ? JSON.parse(existing) : {};
        creators[publishedId] = creator;
        localStorage.setItem("quiz_creators", JSON.stringify(creators));

        toast.success("Quiz Draft published successfully!");
        navigate("/quiz");
      } catch (error: any) {
        console.error("Quiz Draft publish failed:", error);
        toast.error(
          error?.response?.data?.message || "Failed to publish Quiz Draft."
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    const notifyParam = sendNotification ? "true" : "false";

    await createOrUpdateQuiz({
      values: payload,
      id,
      notify: notifyParam,
      onSuccess: (responseData?: any) => {
        toast.success("Quiz Is Saved!");
        const currentUser = getCurrentUser();
        const creator = currentUser?.username || 'unknown';
        let quizId = id;
        if (!id && responseData?.id) {
          quizId = responseData.id;
        }
        if (quizId) {
          const existing = localStorage.getItem('quiz_creators');
          const creators = existing ? JSON.parse(existing) : {};
          creators[quizId] = creator;
          localStorage.setItem('quiz_creators', JSON.stringify(creators));
          console.log(`Stored quiz creator: ${quizId} -> ${creator}`);
        }
        // Delete both manual and auto-save drafts
        const draftIdsToDelete = [
          draftIdToDelete,
          autoSaveDraftId,
        ].filter(Boolean);
        if (draftIdsToDelete.length > 0) {
          const key = getQuizDraftsStorageKey();
          const stored = localStorage.getItem(key);
          if (stored) {
            const drafts = JSON.parse(stored);
            const updated = drafts.filter((d: any) => !draftIdsToDelete.includes(d.id));
            localStorage.setItem(key, JSON.stringify(updated));
          }
        }
        navigate("/quiz");
      },
      onError: (e) => {
        console.error("API error:", e);
        toast.error(e);
      },
      onEnd: () => {
        console.log("API ended");
        setLoading(false);
      },
    });
  };

  return (
    <>
      <div className="card mb-5 mb-xl-10">
        <div
          className="card-header border-0 cursor-pointer"
          role="button"
          data-bs-toggle="collapse"
          data-bs-target="#kt_account_profile_details"
          aria-expanded="true"
          aria-controls="kt_account_profile_details"
        >
          <div className="card-title m-0">
            <h3 className="fw-bolder m-0">
              {id ? (
                "Edit Quiz"
              ) : isDraftMode ? (
                "Edit Quiz Draft"
              ) : (
                "Add Quiz"
              )}
              {isAutoSaving && (
                <span className="badge badge-light-primary ms-3">Auto-saving...</span>
              )}
            </h3>
          </div>
        </div>

        <div id="kt_account_profile_details" className="collapse show">
          <Formik
            initialValues={initData}
            validationSchema={createQuizSchema}
            enableReinitialize={true}
            onSubmit={(values) => {
              if (isDraftMode && currentDraftId) {
                publishQuiz(values, currentDraftId || autoSaveDraftId);
              } else if (id) {
                publishQuiz(values, null);
              } else {
                publishQuiz(values, null);
              }
            }}
          >
            {(formik) => {
              // 🆕 Auto-save effect – placed inside Formik render to access formik.values
              useEffect(() => {
                // Only auto-save for new quizzes (no API id) and when not loading
                if (id || loading) return;

                // Clear previous timer
                if (autoSaveTimer.current) {
                  clearTimeout(autoSaveTimer.current);
                }

                // Check if form has meaningful data
                const hasData =
                  (formik.values.questions && formik.values.questions.length > 0) ||
                  formik.values.rewardCoinsPerQuestion !== undefined ||
                  formik.values.status !== "";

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
                formik.values.questions,
                formik.values.status,
                formik.values.rewardCoinsPerQuestion,
                id,
                loading,
              ]);

              return (
                <Form>
                  <div className="card-body border-top p-9 flexible-quiz-container">
                    <div className="quiz-form-scrollable">
                      <div className="row mb-6">
                        <label className="col-lg-4 col-form-label required fw-bold fs-6">
                          Quiz Status
                        </label>
                        <div className="col-lg-8 fv-row">
                          <select
                            className="form-select form-select-lg form-select-solid"
                            {...formik.getFieldProps("status")}
                          >
                            <option value="">Select status</option>
                            <option value="ACTIVE">Live Now</option>
                            <option value="INACTIVE">Save In Draft</option>
                          </select>
                          <div className="fv-plugins-message-container">
                            <div className="fv-help-block">
                              <ErrorMessage name="status" />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="row mb-6">
                        <label className="col-lg-4 col-form-label required fw-bold fs-6">
                          Reward coins per question
                        </label>
                        <div className="col-lg-8 fv-row">
                          <input
                            type="number"
                            className="form-control form-control-lg form-control-solid"
                            placeholder="Reward coins per question"
                            {...formik.getFieldProps("rewardCoinsPerQuestion")}
                          />
                          <div className="fv-plugins-message-container">
                            <div className="fv-help-block">
                              <ErrorMessage name="rewardCoinsPerQuestion" />
                            </div>
                          </div>
                        </div>
                      </div>

                      <FieldArray name="questions">
                        {({ remove, push }) => (
                          <div className="accordion" id="questionsAccordion">
                            <div className="row">
                              <label className="col-lg-4 col-form-label required fw-bold fs-6">
                                Questions
                              </label>
                              <div className="col-lg-4 fv-plugins-message-container">
                                <div className="fv-help-block">
                                  {typeof formik.errors.questions !== "object" && (
                                    <ErrorMessage name="questions" />
                                  )}
                                </div>
                              </div>
                              <div
                                className="col-lg-4"
                                style={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                  marginBottom: "15px",
                                }}
                              >
                                <button
                                  type="button"
                                  className="btn btn-success"
                                  onClick={() => {
                                    push(initQuestionVal);
                                    setExpandedIndex(formik.values.questions.length);
                                  }}
                                >
                                  Add Question
                                </button>
                                <br />
                                <br />
                              </div>
                            </div>

                            {formik.values.questions.map((question, index) => (
                              <div
                                key={index}
                                style={{ borderRadius: "10px" }}
                                className="accordion-item mb-6 light-container"
                              >
                                <h2 className="accordion-header" id={`heading${index}`}>
                                  <button
                                    style={{ borderRadius: "10px" }}
                                    className={`question-container accordion-button ${
                                      expandedIndex === index ? "" : "collapsed"
                                    } light-container`}
                                    type="button"
                                    data-bs-toggle="collapse"
                                    data-bs-target={`#collapse${index}`}
                                    aria-expanded={expandedIndex === index ? "true" : "false"}
                                    aria-controls={`collapse${index}`}
                                    onClick={() =>
                                      setExpandedIndex(expandedIndex === index ? null : index)
                                    }
                                  >
                                    <label className="col-form-label fw-bold fs-6">
                                      Question {index + 1}: {formik.values.questions[index].question}
                                    </label>
                                  </button>
                                </h2>

                                <div
                                  id={`collapse${index}`}
                                  className={`accordion-collapse collapse ${
                                    expandedIndex === index ? "show" : ""
                                  }`}
                                  aria-labelledby={`heading${index}`}
                                  data-bs-parent="#questionsAccordion"
                                >
                                  <div className="accordion-body px-2 py-4 px-md-4">
                                    <div className="row mb-6 align-items-center">
                                      <label className="col-lg-3 col-form-label required fw-bold fs-6">
                                        Question{" "}
                                        <span style={{ color: "#aaaaaa" }}>
                                          ({question.question.length}/80)
                                        </span>
                                      </label>
                                      <div className="col-lg-9 fv-row">
                                        <div className="d-flex align-items-center">
                                          <Field
                                            type="text"
                                            name={`questions[${index}].question`}
                                            className="form-control form-control-lg form-control-solid me-3"
                                            placeholder="Enter a question"
                                            maxLength={80}
                                            style={{ backgroundColor: "#f1f1f4 " }}
                                          />
                                          <button
                                            type="button"
                                            className="btn btn-bg-light"
                                            onClick={() => remove(index)}
                                          >
                                            <KTIcon iconName={"trash"} className="text-danger fs-2" />
                                          </button>
                                        </div>
                                        <div className="fv-plugins-message-container">
                                          <div className="fv-help-block">
                                            <ErrorMessage
                                              name={`questions[${index}].question`}
                                              component="div"
                                              className="text-danger"
                                            />
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    <FieldArray name={`questions[${index}].options`}>
                                      {({ remove: removeOption, push: pushOption }) => (
                                        <>
                                          <div className="mb-4">
                                            <label className="col-form-label required fw-bold fs-6">
                                              Add Your options
                                            </label>
                                            <div className="fv-plugins-message-container">
                                              <div className="fv-help-block">
                                                {formik.errors.questions &&
                                                  typeof formik.errors.questions[index] === "object" &&
                                                  typeof (formik.errors.questions[index] as any).options !== "object" && (
                                                    <ErrorMessage
                                                      name={`questions[${index}].options`}
                                                      component="div"
                                                      className="text-danger"
                                                    />
                                                  )}
                                              </div>
                                            </div>
                                          </div>

                                          {question.options.map((option, optionIndex) => (
                                            <div key={optionIndex} className="mb-4">
                                              <div className="row g-1 align-items-center flex-nowrap option-row">
                                                <div className="col-auto">
                                                  <Field
                                                    type="radio"
                                                    className="form-check-input"
                                                    name={`questions[${index}].selectedCorrectAnswer`}
                                                    value={String(optionIndex)}
                                                    checked={option.correctAnswer}
                                                    onChange={() => {
                                                      question.options.forEach((_, idx) => {
                                                        formik.setFieldValue(
                                                          `questions[${index}].options[${idx}].correctAnswer`,
                                                          false
                                                        );
                                                      });
                                                      formik.setFieldValue(
                                                        `questions[${index}].options[${optionIndex}].correctAnswer`,
                                                        true
                                                      );
                                                      formik.setFieldValue(
                                                        `questions[${index}].selectedCorrectAnswer`,
                                                        String(optionIndex)
                                                      );
                                                    }}
                                                  />
                                                </div>

                                                <div className="col-auto">
                                                  <label className="col-form-label required fw-bold fs-6 mb-0">
                                                    {option.correctAnswer ? (
                                                      <span className="text-success">Correct</span>
                                                    ) : (
                                                      `Option ${optionIndex + 1}`
                                                    )}
                                                  </label>
                                                </div>

                                                <div className="col">
                                                  <Field
                                                    type="text"
                                                    name={`questions[${index}].options[${optionIndex}].label`}
                                                    className="form-control form-control-lg form-control-solid"
                                                    placeholder="Option text"
                                                    maxLength={36}
                                                    style={{ backgroundColor: "#f1f1f4 !important" }}
                                                  />
                                                </div>

                                                <div className="col-auto">
                                                  <button
                                                    type="button"
                                                    className="btn btn-bg-light"
                                                    onClick={() => removeOption(optionIndex)}
                                                  >
                                                    <KTIcon
                                                      iconName={"trash"}
                                                      className="text-danger fs-2"
                                                    />
                                                  </button>
                                                </div>
                                              </div>

                                              <div className="row g-1 flex-nowrap">
                                                <div className="col-auto" style={{ visibility: "hidden" }}>
                                                  <input type="radio" className="form-check-input" />
                                                </div>
                                                <div className="col-auto" style={{ visibility: "hidden" }}>
                                                  <label className="col-form-label required fw-bold fs-6 mb-0">
                                                    Option X
                                                  </label>
                                                </div>
                                                <div className="col d-flex justify-content-between">
                                                  <ErrorMessage
                                                    name={`questions[${index}].options[${optionIndex}].label`}
                                                    component="div"
                                                    className="text-danger"
                                                  />
                                                  <div className="flex-grow-1"></div>
                                                  <div className="form-text text-muted">
                                                    {option.label.length}/36
                                                  </div>
                                                </div>
                                                <div className="col-auto" style={{ visibility: "hidden" }}>
                                                  <button type="button" className="btn btn-bg-light">
                                                    <KTIcon iconName={"trash"} className="fs-2" />
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          ))}

                                          {question.options.length < 5 && (
                                            <div className="d-flex justify-content-center mt-5">
                                              <button
                                                type="button"
                                                style={{
                                                  borderColor: "grey",
                                                  borderWidth: "1px",
                                                  borderStyle: "solid",
                                                }}
                                                className="btn light-container"
                                                onClick={() => pushOption(initOptionVal)}
                                              >
                                                Add a new option
                                              </button>
                                            </div>
                                          )}
                                        </>
                                      )}
                                    </FieldArray>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </FieldArray>

                      {/* Send Notification Section */}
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
                          Check this to send push notifications to users when the quiz is {id ? "updated" : "published"}.
                        </Typography>
                      </div>
                    </div>
                  </div>

                  <div
                    className="card-footer position-sticky d-flex justify-content-end py-6 px-1"
                    style={{ marginRight: "20px" }}
                  >
                    <CancelButton />
                    {/* Save Draft button - visible only when not editing a published quiz (id) */}
                    {!id && (
                      <button
                        type="button"
                        className="btn btn-secondary me-3"
                        disabled={loading}
                        onClick={() => saveQuizDraftLocally(formik.values)}
                      >
                        Save Draft
                      </button>
                    )}
                    <button type="submit" className="btn btn-primary" disabled={loading}>
                      {!loading ? (id ? "Update" : isDraftMode ? "Publish" : "Save") : "Please wait..."}
                      {loading && (
                        <span className="indicator-progress" style={{ display: "block" }}>
                          Please wait...{" "}
                          <span className="spinner-border spinner-border-sm align-middle ms-2"></span>
                        </span>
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

export default AddQuiz;
