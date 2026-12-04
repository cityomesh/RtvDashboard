
import { FormEvent, useEffect, useState } from "react";
import { PageTitle } from "../../../_metronic/layout/core";
import PollCard from "./PollCard";
import { enqueueSnackbar } from "notistack";
import { fetcher } from "../../modules/service/network";

import NoData from "../../common/nodata/NoData";
import useSWR, { mutate } from "swr";
import Pagination from "../../common/pagination/Pagination";
import { Modal } from "../../../_metronic/partials/widgets/modal/Modal";
import { toast } from "react-toastify";
import Shimmer from "../../common/shimmer/Shimmer";
import { MultipleDeleteModal } from "../../../_metronic/partials/widgets/modal/MultipleDeleteModal";
import { isAdmin, getCurrentUser } from "../../modules/auth/session.ts";
import { isInTrash } from "../../modules/service/trashService";
import { moveToTrash } from "../../modules/service/draftTrashService";   // ✅ trash service

const ViewAllPoll = ()=>{
    const [polls, setPolls] = useState<any[] | null>([]);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [showSelect, setShowSelect] = useState<boolean>(false)
    const [loader, setLoader] = useState<boolean>(true);
    const [pageIndex, setPageIndex] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [pollCreators, setPollCreators] = useState<Record<string, string>>({});
    
    const adminUser = isAdmin();
    const currentUser = getCurrentUser();
    const currentUsername = currentUser?.username || '';

    useEffect(() => {
        const stored = localStorage.getItem('poll_creators');
        if (stored) {
            setPollCreators(JSON.parse(stored));
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search), 500);
        return () => clearTimeout(timer);
    }, [search]);

    const buildUrl = () => {
        let url = `/polls/feed/search?page=${pageIndex}&size=10`;
        if (debouncedSearch.trim() !== "") {
            url += `&query=${debouncedSearch.trim()}`;
        }
        return url;
    };

    const { data: pollsData, error: pollsError } = useSWR(buildUrl, fetcher);

    useEffect(() => {
        if (pollsData) {
            // ✅ Filter out polls that are in trash
            let filtered = pollsData || [];
            filtered = filtered.filter((poll: any) => !isInTrash(poll.id, 'poll'));
            setPolls(filtered);
            setLoader(false);
        }
        if (pollsError) {
            enqueueSnackbar('Failed to fetch Polls', {
                anchorOrigin: {
                    vertical: 'top',
                    horizontal: 'center',
                },
            });
        }
    }, [pollsData, pollsError]);

    const [openMultipleDeleteModal, setMultipleDeleteModal] = useState(false);
    const toggleMultipleDeleteModal = ()=>{
        setMultipleDeleteModal(!openMultipleDeleteModal);
    }

    // ❌ Remove old deletePoll function – now handled inside PollCard
    // const deletePoll = async (id: string)=>{ ... }

    const handleSelect = (id: string) => {
        setSelectedIds(prevSelectedIds => {
            const updatedSelectedIds = new Set(prevSelectedIds);
            if (updatedSelectedIds.has(id)) {
                updatedSelectedIds.delete(id);
            } else {
                updatedSelectedIds.add(id);
            }
            return updatedSelectedIds;
        });
    };

    // Move selected Polls to MongoDB Trash (soft delete).
    const deleteSelectedItems = async () => {
        if (selectedIds.size === 0) return;

        const currentUserObj = getCurrentUser();
        if (!currentUserObj) {
            toast.error("User not logged in");
            return;
        }

        const pollsToDelete = polls?.filter(p => selectedIds.has(p.id)) || [];

        try {
            await Promise.all(
                pollsToDelete.map(poll => moveToTrash("poll", String(poll.id)))
            );

            const updatedCreators = { ...pollCreators };
            selectedIds.forEach(id => { delete updatedCreators[id]; });
            localStorage.setItem("poll_creators", JSON.stringify(updatedCreators));
            setPollCreators(updatedCreators);

            setPolls(prev => prev
                ? prev.filter(item => !selectedIds.has(item.id))
                : null
            );
            setSelectedIds(new Set());
            toast.success("Selected Polls moved to Trash.");
            mutate(buildUrl());
        } catch (error) {
            console.error("Error moving selected Polls to Trash:", error);
            toast.error("Failed to move one or more Polls to Trash.");
        }
    };

    const handleSubmit = () => {
        deleteSelectedItems();
        setShowSelect(!showSelect);
        toggleMultipleDeleteModal();
    };

    // Helper to determine if current user can edit a poll
    const canEdit = (pollId: string): boolean => {
        if (adminUser) return true;
        const creator = pollCreators[pollId];
        return creator === currentUsername;
    };

    return (
        <>
            {openMultipleDeleteModal && <MultipleDeleteModal
                header="Delete Polls?"
                isOpen={openMultipleDeleteModal}
                toggleDialog={toggleMultipleDeleteModal}
                action2={{event: toggleMultipleDeleteModal, label: 'Cancel'}}
                action1={{event: handleSubmit, label: "Delete"}}
                title="Selected Polls"
            />}

            <div className="mb-5 d-flex align-items-center justify-content-between">
                <h2>Polls</h2>
                <input
                    type="text"
                    className="form-control"
                    placeholder="Search poll..."
                    value={search}
                    onChange={(e) => {
                        setPageIndex(0);
                        setSearch(e.target.value);
                    }}
                    style={{ width: '30%', marginBottom:'5px' }}
                />
            </div>

            {loader ? (
                <div className="row g-6 g-xl-9 mb-6 mb-xl-9">
                    <Shimmer />
                </div>
            ) : polls && polls.length > 0 ? (
                <div className='row g-6 g-xl-9 mb-6 mb-xl-9'>
                    {polls?.map((poll) => (
                        <div className='col-12 col-sm-6 col-md-4 d-flex align-items-start' key={poll.id}>
                            {showSelect && (
                                <input
                                    type="checkbox"
                                    checked={selectedIds.has(poll.id)}
                                    onChange={() => handleSelect(poll.id)}
                                    className="me-2"
                                />
                            )}
                            <div className="w-100">
                                <PollCard 
                                    poll={poll} 
                                    deletePoll={async (id: string) => {
                                        try {
                                            await moveToTrash("poll", id);
                                            toast.success("Poll moved to Trash successfully!");
                                            mutate(`/polls/feed/search?page=${pageIndex}&size=10`);
                                        } catch (err) {
                                            toast.error("Failed to move poll to Trash");
                                        }
                                    }}
                                    showEdit={canEdit(poll.id)}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className=''>
                    <NoData title={"Polls"} createUrl={"/poll/create"}/>
                </div>
            )}

            <div
                style={{
                    display: "flex",
                    justifyContent: "center",
                    marginTop: 20,
                    marginBottom: 20,
                }}
            >
                <button
                    disabled={pageIndex === 0}
                    onClick={() => setPageIndex((prev) => Math.max(prev - 1, 0))}
                    className="bg-light"
                    style={{
                        marginRight: 10,
                        width: 100,
                        height: 40,
                        borderRadius: 20,
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        cursor: "pointer",
                        border: "2px solid white",
                        padding: 10,
                        boxShadow: "0px 2px 4px rgba(0,0,0,0.5)",
                    }}
                >
                    Previous
                </button>

                <button
                    disabled={!polls || polls.length < 10}
                    onClick={() => setPageIndex((prev) => prev + 1)}
                    className="bg-light"
                    style={{
                        marginLeft: 10,
                        width: 100,
                        height: 40,
                        borderRadius: 20,
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        cursor: "pointer",
                        border: "2px solid white",
                        padding: 10,
                        boxShadow: "0px 2px 4px rgba(0,0,0,0.5)",
                    }}
                >
                    Next
                </button>
            </div>
        </>
    );
}

export default ViewAllPoll;
