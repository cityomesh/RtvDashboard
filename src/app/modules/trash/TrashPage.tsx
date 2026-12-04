import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { PageTitle } from "../../../_metronic/layout/core";
import { KTIcon } from "../../../_metronic/helpers";
import { getCurrentUser } from "../auth/session";
import {
  ContentType,
  getTrash,
  restoreFromTrash as restoreMongoTrash,
  permanentlyDelete as purgeMongoTrash,
} from "../service/draftTrashService";

interface TrashRow {
  id: string;
  type: ContentType;
  data: any;
  deletedAt?: string;
  deletedBy?: string;
  createdBy?: string;
}

const CONTENT_TYPES: ContentType[] = [
  "news",
  "poll",
  "post",
  "quiz",
  "reel",
];

const getRows = (response: any): any[] => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.content)) return response.content;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.items)) return response.items;
  return [];
};

const getItemTitle = (item: TrashRow): string => {
  const data = item.data || {};

  switch (item.type) {
    case "news":
      return data.title || "Untitled News";
    case "poll":
      return data.question?.title || "Untitled Poll";
    case "post":
      return data.title || "Untitled Post";
    case "quiz":
      return (
        data.questions?.[0]?.question ||
        data.title ||
        "Untitled Quiz"
      );
    case "reel":
      return data.title || data.description || "Untitled Reel";
    default:
      return "Untitled Item";
  }
};

const getListRoute = (type: ContentType): string => {
  switch (type) {
    case "news": return "/news";
    case "poll": return "/polls";
    case "post": return "/posts";
    case "quiz": return "/quiz";
    case "reel": return "/reels";
  }
};

const TrashPage: React.FC = () => {
  const [items, setItems] = useState<TrashRow[]>([]);
  const [filter, setFilter] = useState<"all" | ContentType>("all");
  const [loading, setLoading] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);

  const currentUser = getCurrentUser();
  const isAdmin =
    String(currentUser?.role || "").toUpperCase() === "ADMIN";

  const navigate = useNavigate();

  const loadTrash = useCallback(async () => {
    setLoading(true);

    try {
      const results = await Promise.all(
        CONTENT_TYPES.map(async (type) => {
          const response = await getTrash(type);
          return { type, records: getRows(response) };
        })
      );

      const combined: TrashRow[] = [];

      results.forEach(({ type, records }) => {
        records.forEach((record: any) => {
          const id = String(record?.id || record?._id || "");
          if (!id) return;

          combined.push({
            id,
            type,
            data: record,
            deletedAt: record.deletedAt || record.updatedAt,
            deletedBy: record.deletedBy || record.createdBy,
            createdBy: record.createdBy,
          });
        });
      });

      combined.sort((a, b) => {
        const dateA = a.deletedAt
          ? new Date(a.deletedAt).getTime()
          : 0;
        const dateB = b.deletedAt
          ? new Date(b.deletedAt).getTime()
          : 0;
        return dateB - dateA;
      });

      setItems(combined);
    } catch (error: any) {
      console.error("MongoDB Trash loading failed:", error);
      toast.error(
        error?.response?.data?.message ||
        "Failed to load Trash from server"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const handleRestore = async (item: TrashRow) => {
    if (workingId) return;

    setWorkingId(item.id);

    try {
      await restoreMongoTrash(item.type, item.id);

      toast.success(
        `${item.type.toUpperCase()} restored successfully!`
      );

      await loadTrash();
      navigate(getListRoute(item.type));
    } catch (error: any) {
      console.error("MongoDB Trash restore failed:", error);
      toast.error(
        error?.response?.data?.message ||
        "Failed to restore item"
      );
    } finally {
      setWorkingId(null);
    }
  };

  const handlePermanentDelete = async (item: TrashRow) => {
    if (!isAdmin) {
      toast.error("Only Admin can permanently delete items.");
      return;
    }

    if (workingId) return;

    const confirmed = window.confirm(
      `Permanently delete this ${item.type.toUpperCase()}? This cannot be undone.`
    );

    if (!confirmed) return;

    setWorkingId(item.id);

    try {
      await purgeMongoTrash(item.type, item.id);

      toast.success(
        `${item.type.toUpperCase()} permanently deleted.`
      );

      await loadTrash();
    } catch (error: any) {
      console.error("MongoDB permanent delete failed:", error);
      toast.error(
        error?.response?.data?.message ||
        "Failed to permanently delete item"
      );
    } finally {
      setWorkingId(null);
    }
  };

  const visibleItems =
    filter === "all"
      ? items
      : items.filter((item) => item.type === filter);

  return (
    <>
      <PageTitle description="" breadcrumbs={[]}>
        Trash
      </PageTitle>

      <div className="card mb-5 mb-xl-10">
        <div className="card-header border-0 align-items-center">
          <div>
            <h3 className="fw-bolder m-0 my-5">
              Deleted Items (Trash)
            </h3>
            <div className="text-muted fs-7">
              MongoDB Trash records for News, Polls, Posts, Quizzes and Reels
            </div>
          </div>

          <button
            className="btn btn-sm btn-light-primary"
            onClick={loadTrash}
            disabled={loading}
          >
            <KTIcon iconName="arrows-circle" className="fs-4 me-1" />
            Refresh
          </button>
        </div>

        <div className="card-body border-top p-9">
          <div className="d-flex flex-wrap gap-2 mb-7">
            <button
              className={`btn btn-sm ${
                filter === "all"
                  ? "btn-primary"
                  : "btn-light"
              }`}
              onClick={() => setFilter("all")}
            >
              All ({items.length})
            </button>

            {CONTENT_TYPES.map((type) => {
              const count = items.filter(
                (item) => item.type === type
              ).length;

              return (
                <button
                  key={type}
                  className={`btn btn-sm ${
                    filter === type
                      ? "btn-primary"
                      : "btn-light"
                  }`}
                  onClick={() => setFilter(type)}
                >
                  {type.toUpperCase()} ({count})
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="text-center py-10">
              <span className="spinner-border spinner-border-sm me-2" />
              Loading Trash from MongoDB...
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="text-center text-muted py-10">
              Trash is empty. Deleted items will appear here.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-row-bordered table-row-gray-300 gy-5 align-middle">
                <thead>
                  <tr className="fw-bold text-muted">
                    <th>Type</th>
                    <th>Title / Question</th>
                    <th>Created By</th>
                    <th>Deleted At</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleItems.map((item) => (
                    <tr key={`${item.type}-${item.id}`}>
                      <td>
                        <span className="badge badge-light-primary">
                          {item.type.toUpperCase()}
                        </span>
                      </td>

                      <td className="fw-semibold">
                        {getItemTitle(item)}
                      </td>

                      <td>
                        {item.createdBy || "-"}
                      </td>

                      <td>
                        {item.deletedAt &&
                        !Number.isNaN(new Date(item.deletedAt).getTime())
                          ? new Date(item.deletedAt).toLocaleString()
                          : "-"}
                      </td>

                      <td className="text-end">
                        <button
                          className="btn btn-sm btn-light-success me-2"
                          onClick={() => handleRestore(item)}
                          disabled={workingId !== null}
                          title="Restore"
                        >
                          {workingId === item.id ? (
                            <span className="spinner-border spinner-border-sm" />
                          ) : (
                            <>
                              <KTIcon
                                iconName="arrow-left"
                                className="fs-4 me-1"
                              />
                              Restore
                            </>
                          )}
                        </button>

                        {isAdmin && (
                          <button
                            className="btn btn-sm btn-light-danger"
                            onClick={() => handlePermanentDelete(item)}
                            disabled={workingId !== null}
                            title="Permanently Delete"
                          >
                            <KTIcon
                              iconName="trash"
                              className="fs-4 me-1"
                            />
                            Delete Permanently
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default TrashPage;
