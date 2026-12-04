import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { KTIcon } from "../../../../_metronic/helpers";
import { PageTitle } from "../../../../_metronic/layout/core";
import { getDrafts, moveToTrash } from "../../../modules/service/draftTrashService";

interface Draft {
  id: string;
  title?: string;
  description?: string;
  bannerImage?: string | null;
  video?: any;
  tags?: string[];
  categoryType?: string;
  district?: string;
  createdAt?: string;
  updatedAt?: string;
  draftUpdatedAt?: string;
}

const ViewDrafts: React.FC = () => {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadDrafts = useCallback(async () => {
    setLoading(true);
    try {
      const response = await getDrafts("news");

      const items = Array.isArray(response)
        ? response
        : Array.isArray(response?.content)
        ? response.content
        : Array.isArray(response?.data)
        ? response.data
        : [];

      setDrafts(
        items.map((item: any) => ({
          ...item,
          id: String(item.id || item._id),
        }))
      );
    } catch (error: any) {
      console.error("Failed to load News Drafts:", error);

      if (error.response?.status === 401) {
        toast.error("Session expired. Please login again.");
        navigate("/login");
      } else if (error.response?.status === 403) {
        toast.error("You do not have permission to view these drafts.");
      } else {
        toast.error("Failed to load News Drafts from server.");
      }

      setDrafts([]);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Move this News Draft to Trash?")) return;

    setDeletingId(id);
    try {
      await moveToTrash("news", id);
      setDrafts((previous) => previous.filter((draft) => draft.id !== id));
      toast.success("News Draft moved to Trash.");
    } catch (error: any) {
      console.error("Failed to move News Draft to Trash:", error);

      if (error.response?.status === 401) {
        toast.error("Session expired. Please login again.");
        navigate("/login");
      } else if (error.response?.status === 403) {
        toast.error("You do not have permission to delete this draft.");
      } else {
        toast.error("Failed to move Draft to Trash.");
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleEdit = (draft: Draft) => {
    navigate(`/news/create?draftId=${encodeURIComponent(draft.id)}`);
  };

  const formatDate = (date?: string) => {
    if (!date) return "—";

    const parsedDate = new Date(date);
    return Number.isNaN(parsedDate.getTime())
      ? "—"
      : parsedDate.toLocaleString();
  };

  return (
    <>
      <PageTitle description="" breadcrumbs={[]}>
        Drafts
      </PageTitle>

      <div className="card mb-5 mb-xl-10">
        <div className="card-header border-0">
          <div className="d-flex align-items-center justify-content-between w-100">
            <h3 className="fw-bolder m-0 my-5">News Drafts</h3>

            <button
              type="button"
              className="btn btn-light-primary"
              onClick={() => void loadDrafts()}
              disabled={loading}
            >
              <KTIcon iconName="arrows-loop" className="fs-3 me-1" />
              Refresh
            </button>
          </div>
        </div>

        <div className="card-body border-top p-9">
          {loading ? (
            <div className="text-center py-10">
              <span className="spinner-border text-primary" />
              <p className="mt-3">Loading News Drafts...</p>
            </div>
          ) : drafts.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-muted">
                No News Drafts found. Create a News Article and use Save Draft.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-row-bordered table-row-gray-300 gy-5">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Created</th>
                    <th>Last Updated</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {drafts.map((draft) => (
                    <tr key={draft.id}>
                      <td>{draft.title || "Untitled"}</td>

                      <td>{formatDate(draft.createdAt)}</td>

                      <td>
                        {formatDate(draft.draftUpdatedAt || draft.updatedAt)}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-icon btn-light me-2"
                          onClick={() => handleEdit(draft)}
                          title="Edit Draft"
                          disabled={deletingId === draft.id}
                        >
                          <KTIcon
                            iconName="pencil"
                            className="fs-3 text-primary"
                          />
                        </button>

                        <button
                          type="button"
                          className="btn btn-sm btn-icon btn-light"
                          onClick={() => void handleDelete(draft.id)}
                          title="Move to Trash"
                          disabled={deletingId === draft.id}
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
            type="button"
            className="btn btn-primary"
            onClick={() => navigate("/news/create")}
          >
            Create New News
          </button>
        </div>
      </div>
    </>
  );
};

export default ViewDrafts;
