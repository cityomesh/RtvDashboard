import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { KTIcon } from "../../../_metronic/helpers";
import { PageTitle } from "../../../_metronic/layout/core";
import { getCurrentUser } from "../../modules/auth/session";
import {
  getDrafts,
  moveToTrash,
} from "../../modules/service/draftTrashService";

const getPostDraftsStorageKey = (): string => {
  const user = getCurrentUser();
  if (!user) return "post_drafts_anonymous";
  const identifier = user.username || "unknown";
  return `post_drafts_${identifier}`;
};

interface DraftPost {
  id: string;
  title?: string;
  description?: string;
  bannerImage?: string | null;
  video?: any;
  createdAt?: string;
  updatedAt?: string;
  draftUpdatedAt?: string;
  source: "mongo" | "local";
}

const isMongoId = (value: string) => /^[a-f0-9]{24}$/i.test(value);

const ViewPostDrafts: React.FC = () => {
  const [drafts, setDrafts] = useState<DraftPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadDrafts = async () => {
    setLoading(true);

    let mongoDrafts: DraftPost[] = [];

    try {
      const response = await getDrafts("post");
      const rows = Array.isArray(response)
        ? response
        : Array.isArray(response?.content)
          ? response.content
          : Array.isArray(response?.data)
            ? response.data
            : [];

      mongoDrafts = rows
        .filter((item: any) => item && (item.id || item._id))
        .map((item: any) => ({
          ...item,
          id: String(item.id || item._id),
          source: "mongo" as const,
        }));
    } catch (error) {
      console.error("Failed to load Post Drafts from MongoDB:", error);
      toast.error("Could not load server Drafts. Showing saved local Drafts.");
    }

    // Retain older localStorage Drafts; do not delete or overwrite them.
    let localDrafts: DraftPost[] = [];

    try {
      const key = getPostDraftsStorageKey();
      const stored = localStorage.getItem(key);
      const parsed = stored ? JSON.parse(stored) : [];

      if (Array.isArray(parsed)) {
        localDrafts = parsed
          .filter((item: any) => item && item.id)
          .map((item: any) => ({
            ...item,
            id: String(item.id),
            source: "local" as const,
          }));
      }
    } catch (error) {
      console.error("Failed to read legacy local Post Drafts:", error);
    }

    // MongoDB records are authoritative. Avoid duplicate IDs in the combined list.
    const mongoIds = new Set(mongoDrafts.map((item) => item.id));
    const combined = [
      ...mongoDrafts,
      ...localDrafts.filter((item) => !mongoIds.has(item.id)),
    ];

    setDrafts(combined);
    setLoading(false);
  };

  useEffect(() => {
    loadDrafts();
  }, []);

  const handleDelete = async (draft: DraftPost) => {
    if (!window.confirm("Move this Post Draft to Trash?")) return;

    setDeletingId(draft.id);

    try {
      if (draft.source === "mongo" || isMongoId(draft.id)) {
        await moveToTrash("post", draft.id);
        toast.success("Post Draft moved to Trash.");
      } else {
        // Legacy localStorage Draft: preserve existing local-only behavior.
        const key = getPostDraftsStorageKey();
        const stored = localStorage.getItem(key);
        const oldDrafts = stored ? JSON.parse(stored) : [];
        const updated = Array.isArray(oldDrafts)
          ? oldDrafts.filter((item: any) => String(item.id) !== draft.id)
          : [];

        localStorage.setItem(key, JSON.stringify(updated));
        toast.success("Legacy local Post Draft deleted.");
      }

      setDrafts((previous) => previous.filter((item) => item.id !== draft.id));
    } catch (error: any) {
      console.error("Post Draft delete/move to Trash failed:", error);
      toast.error(
        error?.response?.data?.message || "Could not move Post Draft to Trash."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleEdit = (draft: DraftPost) => {
    sessionStorage.setItem("editing_post_draft_id", draft.id);
    navigate(`/post/create?draftId=${encodeURIComponent(draft.id)}`);
  };

  return (
    <>
      <PageTitle description="" breadcrumbs={[]}>
        Post Drafts
      </PageTitle>

      <div className="card mb-5 mb-xl-10">
        <div className="card-header border-0">
          <h3 className="fw-bolder m-0 my-5">
            Post Drafts (not published)
          </h3>
        </div>

        <div className="card-body border-top p-9">
          {loading ? (
            <p>Loading Post Drafts...</p>
          ) : drafts.length === 0 ? (
            <p>
              No Post Drafts found. Create a post and click "Save Draft" to
              save it.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table table-row-bordered table-row-gray-300 gy-5">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Last Updated</th>
                    <th>Storage</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((draft) => (
                    <tr key={`${draft.source}-${draft.id}`}>
                      <td>{draft.title || "Untitled"}</td>
                      <td>
                        {draft.draftUpdatedAt || draft.updatedAt || draft.createdAt
                          ? new Date(
                              draft.draftUpdatedAt ||
                                draft.updatedAt ||
                                draft.createdAt!
                            ).toLocaleString()
                          : "-"}
                      </td>
                      <td>
                        {draft.source === "mongo"
                          ? "Server"
                          : "Legacy local"}
                      </td>
                      <td>
                        <button
                          className="btn btn-sm btn-icon btn-light me-2"
                          onClick={() => handleEdit(draft)}
                          title="Edit draft"
                          disabled={deletingId === draft.id}
                        >
                          <KTIcon
                            iconName="pencil"
                            className="fs-3 text-primary"
                          />
                        </button>

                        <button
                          className="btn btn-sm btn-icon btn-light"
                          onClick={() => handleDelete(draft)}
                          title="Move to Trash"
                          disabled={deletingId === draft.id}
                        >
                          <KTIcon
                            iconName="trash"
                            className="fs-3 text-danger"
                          />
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
            onClick={() => navigate("/post/create")}
          >
            Create New Post
          </button>
        </div>
      </div>
    </>
  );
};

export default ViewPostDrafts;
