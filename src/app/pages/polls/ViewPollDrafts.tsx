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

const getPollDraftsStorageKey = (): string => {
  const user = getCurrentUser();
  if (!user) return "poll_drafts_anonymous";
  return `poll_drafts_${user.username || "unknown"}`;
};

interface DraftPoll {
  id: string;
  question?: { title?: string; options?: any[] };
  expiryDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
  draftUpdatedAt?: string;
  source: "mongo" | "local";
  [key: string]: any;
}

const ViewPollDrafts: React.FC = () => {
  const [drafts, setDrafts] = useState<DraftPoll[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadDrafts = useCallback(async () => {
    setLoading(true);
    let serverDrafts: DraftPoll[] = [];

    try {
      const response = await getDrafts("poll");
      const rows = Array.isArray(response)
        ? response
        : Array.isArray(response?.content)
        ? response.content
        : Array.isArray(response?.data)
        ? response.data
        : [];

      serverDrafts = rows.map((item: any) => ({
        ...item,
        id: String(item.id || item._id),
        source: "mongo" as const,
      }));
    } catch (error) {
      console.error("Failed to load Poll Drafts from server:", error);
      toast.error("Could not load server Poll Drafts. Showing local Drafts.");
    }

    // Keep legacy localStorage Drafts visible; do not delete/migrate them silently.
    let localDrafts: DraftPoll[] = [];
    try {
      const stored = localStorage.getItem(getPollDraftsStorageKey());
      const rows = stored ? JSON.parse(stored) : [];
      localDrafts = (Array.isArray(rows) ? rows : []).map((item: any) => ({
        ...item,
        id: String(item.id),
        source: "local" as const,
      }));
    } catch (error) {
      console.error("Failed to read legacy Poll Drafts:", error);
    }

    const serverIds = new Set(serverDrafts.map((item) => item.id));
    const merged = [
      ...serverDrafts,
      ...localDrafts.filter((item) => !serverIds.has(item.id)),
    ];

    setDrafts(merged);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadDrafts();
  }, [loadDrafts]);

  const handleDelete = async (draft: DraftPoll) => {
    if (!window.confirm("Move this Poll Draft to Trash?")) return;

    if (draft.source === "mongo") {
      try {
        await moveToTrash("poll", draft.id);
        toast.success("Poll Draft moved to Trash.");
        await loadDrafts();
      } catch (error) {
        console.error("Failed to move Poll Draft to Trash:", error);
        toast.error("Failed to move Poll Draft to Trash.");
      }
      return;
    }

    const key = getPollDraftsStorageKey();
    const stored = localStorage.getItem(key);
    const rows: any[] = stored ? JSON.parse(stored) : [];
    const updated = rows.filter((item) => String(item.id) !== draft.id);
    localStorage.setItem(key, JSON.stringify(updated));
    setDrafts((previous) => previous.filter((item) => item.id !== draft.id));
    toast.success("Legacy local Poll Draft deleted.");
  };

  const handleEdit = (draft: DraftPoll) => {
    sessionStorage.setItem("editing_poll_draft_id", draft.id);
    navigate(`/poll/create?draftId=${encodeURIComponent(draft.id)}`);
  };

  return (
    <>
      <PageTitle description="" breadcrumbs={[]}>Poll Drafts</PageTitle>
      <div className="card mb-5 mb-xl-10">
        <div className="card-header border-0">
          <h3 className="fw-bolder m-0 my-5">Poll Drafts (not published)</h3>
        </div>
        <div className="card-body border-top p-9">
          {loading ? (
            <p>Loading Poll Drafts...</p>
          ) : drafts.length === 0 ? (
            <p>No Poll Drafts found. Create a Poll and click Save Draft.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-row-bordered table-row-gray-300 gy-5">
                <thead>
                  <tr>
                    <th>Question</th>
                    <th>Last Updated</th>
                    <th>Storage</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((draft) => (
                    <tr key={`${draft.source}-${draft.id}`}>
                      <td>{draft.question?.title || "Untitled"}</td>
                      <td>
                        {draft.draftUpdatedAt || draft.updatedAt || draft.createdAt
                          ? new Date(
                              draft.draftUpdatedAt || draft.updatedAt || draft.createdAt!
                            ).toLocaleString()
                          : "-"}
                      </td>
                      <td>{draft.source === "mongo" ? "MongoDB" : "Legacy local"}</td>
                      <td>
                        <button
                          className="btn btn-sm btn-icon btn-light me-2"
                          onClick={() => handleEdit(draft)}
                          title="Edit Draft"
                        >
                          <KTIcon iconName="pencil" className="fs-3 text-primary" />
                        </button>
                        <button
                          className="btn btn-sm btn-icon btn-light"
                          onClick={() => handleDelete(draft)}
                          title="Move to Trash"
                        >
                          <KTIcon iconName="trash" className="fs-3 text-danger" />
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
          <button className="btn btn-primary" onClick={() => navigate("/poll/create")}>
            Create New Poll
          </button>
        </div>
      </div>
    </>
  );
};

export default ViewPollDrafts;
