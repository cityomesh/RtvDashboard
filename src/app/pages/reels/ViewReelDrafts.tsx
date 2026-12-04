import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { KTIcon } from "../../../_metronic/helpers";
import { PageTitle } from "../../../_metronic/layout/core";
import { getCurrentUser } from "../../modules/auth/session";
import { getDrafts, moveToTrash } from "../../modules/service/draftTrashService";

const getReelDraftsStorageKey = (): string => {
  const user = getCurrentUser();
  if (!user) return "reel_drafts_anonymous";
  const identifier = user.username || "unknown";
  return `reel_drafts_${identifier}`;
};

interface DraftReel {
  id: string;
  title: string;
  video: any;
  createdAt: string;
  updatedAt: string;
  source?: "mongo" | "local";
}

const ViewReelDrafts: React.FC = () => {
  const [drafts, setDrafts] = useState<DraftReel[]>([]);
  const navigate = useNavigate();

  const loadDrafts = useCallback(async () => {
    let mongoDrafts: DraftReel[] = [];

    try {
      const response = await getDrafts("reel");
      const records = Array.isArray(response)
        ? response
        : Array.isArray(response?.content)
        ? response.content
        : Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.data?.content)
        ? response.data.content
        : [];

      mongoDrafts = records
        .map((item: any) => ({
          ...item,
          id: String(item.id || item._id || ""),
          source: "mongo" as const,
        }))
        .filter((item: DraftReel) => item.id);
    } catch (error) {
      console.error("Failed to load MongoDB Reel drafts:", error);
      toast.error("Could not load Reel drafts from server.");
    }

    // Preserve and display older localStorage drafts.
    let localDrafts: DraftReel[] = [];
    try {
      const stored = localStorage.getItem(getReelDraftsStorageKey());
      const parsed = stored ? JSON.parse(stored) : [];

      if (Array.isArray(parsed)) {
        localDrafts = parsed
          .map((item: any) => ({
            ...item,
            id: String(item.id || item._id || ""),
            source: "local" as const,
          }))
          .filter((item: DraftReel) => item.id);
      }
    } catch (error) {
      console.error("Failed to read old local Reel drafts:", error);
    }

    const mongoIds = new Set(mongoDrafts.map((item) => item.id));
    setDrafts([
      ...mongoDrafts,
      ...localDrafts.filter((item) => !mongoIds.has(item.id)),
    ]);
  }, []);

  useEffect(() => {
    loadDrafts();
  }, [loadDrafts]);

  const handleDelete = async (draft: DraftReel) => {
    if (!window.confirm("Move this draft to Trash?")) return;

    try {
      if (draft.source === "mongo") {
        await moveToTrash("reel", draft.id);
        toast.success("Reel draft moved to Trash.");
      } else {
        const key = getReelDraftsStorageKey();
        const stored = localStorage.getItem(key);
        const existing = stored ? JSON.parse(stored) : [];
        const updated = Array.isArray(existing)
          ? existing.filter(
              (item: any) => String(item.id || item._id || "") !== draft.id
            )
          : [];

        localStorage.setItem(key, JSON.stringify(updated));
        toast.success("Local Reel draft deleted.");
      }

      setDrafts((previous) =>
        previous.filter((item) => item.id !== draft.id)
      );
    } catch (error: any) {
      console.error("Failed to delete Reel draft:", error);
      toast.error(
        error?.response?.data?.message || "Unable to move Reel draft to Trash."
      );
    }
  };

  const handleEdit = (draft: DraftReel) => {
    sessionStorage.setItem("editing_reel_draft_id", draft.id);
    navigate(`/reels/create?draftId=${draft.id}`);
  };

  return (
    <>
      <PageTitle description="" breadcrumbs={[]}>Reel Drafts</PageTitle>
      <div className="card mb-5 mb-xl-10">
        <div className="card-header border-0">
          <h3 className="fw-bolder m-0 my-5">Local Reel Drafts (not published)</h3>
        </div>
        <div className="card-body border-top p-9">
          {drafts.length === 0 ? (
            <p>No reel drafts found. Create a reel and click "Save Draft" to store a draft locally.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-row-bordered table-row-gray-300 gy-5">
                <thead>
                  <tr><th>Title</th><th>Created</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {drafts.map((draft) => (
                    <tr key={draft.id}>
                      <td>{draft.title || "Untitled"}</td>
                      <td>{new Date(draft.createdAt).toLocaleString()}</td>
                      <td>
                        <button
                          className="btn btn-sm btn-icon btn-light me-2"
                          onClick={() => handleEdit(draft)}
                          title="Edit draft"
                        >
                          <KTIcon iconName="pencil" className="fs-3 text-primary" />
                        </button>
                        <button
                          className="btn btn-sm btn-icon btn-light"
                          onClick={() => handleDelete(draft)}
                          title="Delete draft"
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
          <button className="btn btn-primary" onClick={() => navigate("/reels/create")}>Create New Reel</button>
        </div>
      </div>
    </>
  );
};

export default ViewReelDrafts;
