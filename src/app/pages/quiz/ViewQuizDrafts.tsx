import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { KTIcon } from "../../../_metronic/helpers";
import { PageTitle } from "../../../_metronic/layout/core";
import { getCurrentUser } from "../../modules/auth/session";
import {
  getDrafts,
  moveToTrash,
} from "../../modules/service/draftTrashService";

interface DraftQuiz {
  id: string;
  questions: any[];
  status?: string | null;
  rewardCoinsPerQuestion?: number;
  quizType?: string;
  createdAt?: string;
  updatedAt?: string;
  draftUpdatedAt?: string;
}

const getQuizDraftsStorageKey = (): string => {
  const user = getCurrentUser();
  if (!user) return "quiz_drafts_anonymous";
  return `quiz_drafts_${user.username || "unknown"}`;
};

const ViewQuizDrafts: React.FC = () => {
  const [drafts, setDrafts] = useState<DraftQuiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadDrafts = useCallback(async () => {
    setLoading(true);

    try {
      const result = await getDrafts("quiz");

      const serverDrafts: any[] = Array.isArray(result)
        ? result
        : Array.isArray(result?.content)
        ? result.content
        : Array.isArray(result?.data)
        ? result.data
        : [];

      const normalizedServerDrafts: DraftQuiz[] = serverDrafts.map(
        (draft: any) => ({
          ...draft,
          id: String(draft.id || draft._id),
          questions: draft.questions || [],
        })
      );

      // Keep old localStorage drafts visible; do not delete legacy data.
      const stored = localStorage.getItem(getQuizDraftsStorageKey());
      const localDrafts: DraftQuiz[] = stored
        ? JSON.parse(stored)
        : [];

      const merged = [
        ...normalizedServerDrafts,
        ...localDrafts.filter(
          (localDraft) =>
            !normalizedServerDrafts.some(
              (serverDraft) => serverDraft.id === localDraft.id
            )
        ),
      ];

      setDrafts(merged);
    } catch (error: any) {
      console.error("Quiz Draft list load failed:", error);
      toast.error(
        error?.response?.data?.message ||
          "Unable to load Quiz Drafts from server."
      );
      setDrafts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDrafts();
  }, [loadDrafts]);

  const handleDelete = async (draft: DraftQuiz) => {
    if (!window.confirm("Move this Quiz Draft to Trash?")) return;

    setDeletingId(draft.id);

    try {
      // MongoDB ObjectId Draft: move to backend Trash.
      if (/^[a-f\d]{24}$/i.test(draft.id)) {
        await moveToTrash("quiz", draft.id);
      } else {
        // Legacy localStorage Draft: retain old local delete behavior.
        const key = getQuizDraftsStorageKey();
        const stored = localStorage.getItem(key);
        const localDrafts: DraftQuiz[] = stored
          ? JSON.parse(stored)
          : [];

        localStorage.setItem(
          key,
          JSON.stringify(
            localDrafts.filter((item) => item.id !== draft.id)
          )
        );
      }

      toast.success("Quiz Draft moved to Trash.");
      await loadDrafts();
    } catch (error: any) {
      console.error("Quiz Draft delete failed:", error);
      toast.error(
        error?.response?.data?.message ||
          "Failed to move Quiz Draft to Trash."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleEdit = (draft: DraftQuiz) => {
    sessionStorage.setItem("editing_quiz_draft_id", draft.id);
    navigate(`/quiz/create?draftId=${encodeURIComponent(draft.id)}`);
  };

  return (
    <>
      <PageTitle description="" breadcrumbs={[]}>
        Quiz Drafts
      </PageTitle>

      <div className="card mb-5 mb-xl-10">
        <div className="card-header border-0">
          <h3 className="fw-bolder m-0 my-5">
            Quiz Drafts (not published)
          </h3>

          <div className="d-flex align-items-center">
            <button
              className="btn btn-sm btn-light-primary my-5"
              onClick={loadDrafts}
              disabled={loading}
            >
              <KTIcon iconName="arrows-loop" className="fs-4 me-1" />
              Refresh
            </button>
          </div>
        </div>

        <div className="card-body border-top p-9">
          {loading ? (
            <div className="text-center py-10">
              <span className="spinner-border spinner-border-sm me-2" />
              Loading Quiz Drafts...
            </div>
          ) : drafts.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-muted mb-0">
                No Quiz Drafts found. Save a Quiz as Draft to see it here.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-row-bordered table-row-gray-300 gy-5">
                <thead>
                  <tr>
                    <th>Questions Count</th>
                    <th>Reward Coins</th>
                    <th>Status</th>
                    <th>Last Updated</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {drafts.map((draft) => (
                    <tr key={draft.id}>
                      <td>{draft.questions.length} questions</td>
                      <td>{draft.rewardCoinsPerQuestion ?? 0}</td>
                      <td>{draft.status || "Not selected"}</td>
                      <td>
                        {draft.draftUpdatedAt || draft.updatedAt
                          ? new Date(
                              draft.draftUpdatedAt || draft.updatedAt!
                            ).toLocaleString()
                          : "-"}
                      </td>
                      <td>
                        <button
                          className="btn btn-sm btn-icon btn-light me-2"
                          onClick={() => handleEdit(draft)}
                          title="Edit draft"
                        >
                          <KTIcon
                            iconName="pencil"
                            className="fs-3 text-primary"
                          />
                        </button>

                        <button
                          className="btn btn-sm btn-icon btn-light"
                          onClick={() => handleDelete(draft)}
                          disabled={deletingId === draft.id}
                          title="Move draft to Trash"
                        >
                          {deletingId === draft.id ? (
                            <span className="spinner-border spinner-border-sm" />
                          ) : (
                            <KTIcon
                              iconName="trash"
                              className="fs-3 text-danger"
                            />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card-footer d-flex justify-content-end py-6 px-9">
          <button
            className="btn btn-primary"
            onClick={() => navigate("/quiz/create")}
          >
            Create New Quiz
          </button>
        </div>
      </div>
    </>
  );
};

export default ViewQuizDrafts;
