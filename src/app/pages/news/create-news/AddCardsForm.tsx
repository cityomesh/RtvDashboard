import React, { useEffect, useState } from 'react';
import { useFormik } from 'formik';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Button, Paper, Typography, Box, IconButton } from '@mui/material';
import { SimpleStoryCardModal } from './StoryCardModal';
import { IStoryCard, adSchema } from './CreateNewsFormDetails.ts';
import { KTIcon } from '../../../../_metronic/helpers';
import client from '../../../modules/service/network.ts';

interface IAddPayload {
    storyCards: IStoryCard[];
    adRepeatCount: number;
    newsInterval: number;
}

const AddCardsForm: React.FC = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [cardToEdit, setCardToEdit] = useState<IStoryCard | null>(null);

    const [initData, setInitData] = useState<IAddPayload>({ 
        storyCards: [], 
        adRepeatCount: 5,
        newsInterval: 5
    });

    useEffect(() => {
        if (id) {
            setLoading(true);
            client.get(`/news/${id}`)
                .then((response) => {
                    const data = response.data;
                    const cards: IStoryCard[] = [];
                    if (data.storyCards && Array.isArray(data.storyCards)) {
                        data.storyCards.forEach((card: any, index: number) => {
                            cards.push({
                                id: card.id || `card_${index}`,
                                bannerImage: card.bannerImage || '',
                                description: card.description || '',
                            });
                        });
                    }
                    setInitData({ 
                        storyCards: cards, 
                        adRepeatCount: data.adRepeatCount || 5,
                        newsInterval: data.newsInterval || 5
                    });
                })
                .catch((error) => {
                    console.error("Error fetching add details:", error);
                    toast.error("Failed to fetch add details.");
                })
                .finally(() => {
                    setLoading(false);
                });
        } else {
            setInitData({ storyCards: [], adRepeatCount: 5, newsInterval: 5 });
        }
    }, [id]);

    const formik = useFormik<IAddPayload>({
        initialValues: initData,
        validationSchema: adSchema,
        enableReinitialize: true,
        onSubmit: async (values) => {
            setLoading(true);
            try {
                const payload = {
                    storyCards: Array.isArray(values.storyCards) ? values.storyCards : [],
                    title: null,
                    description: null,
                    bannerImage: null,
                    video: null,
                    isAd: true,
                    adRepeatCount: values.adRepeatCount,
                    newsInterval: values.newsInterval,
                };

                console.log("Submitting add payload:", payload);

                const response = id
                    ? await client.put(`/news/${id}?notify=false`, payload)
                    : await client.post(`/news?notify=false`, payload);

                if (response.status >= 200 && response.status < 300) {
                    toast.success(`Add ${id ? 'updated' : 'created'} successfully!`);
                    navigate("/news");
                } else {
                    toast.error(`Operation failed!`);
                }
            } catch (error: any) {
                console.error("Error saving add:", error);
                const message = error?.response?.data?.message || error.message || "An error occurred while saving the add.";
                toast.error(message);
            } finally {
                setLoading(false);
            }
        },
    });

    const handleOpenModal = () => {
        setCardToEdit(null);
        setIsModalOpen(true);
    };

    const handleEditCard = (card: IStoryCard) => {
        setCardToEdit(card);
        setIsModalOpen(true);
    };

    const handleDeleteCard = (cardId: string) => {
        const currentCards = Array.isArray(formik.values.storyCards) ? formik.values.storyCards : [];
        const updatedCards = currentCards.filter(c => c.id !== cardId);
        formik.setFieldValue('storyCards', updatedCards);
        formik.setFieldTouched('storyCards', true);
        formik.validateField('storyCards');
    };

    const handleSaveCard = (card: IStoryCard) => {
        if (card.description === '') {
            card.description = null;
        }
        const currentCards = Array.isArray(formik.values.storyCards) ? formik.values.storyCards : [];
        const existingIndex = currentCards.findIndex(c => c.id === card.id);

        let updatedCards: IStoryCard[];
        if (existingIndex > -1) {
            updatedCards = [...currentCards];
            updatedCards[existingIndex] = card;
        } else {
            updatedCards = [...currentCards, card];
        }

        formik.setFieldValue('storyCards', updatedCards);
        formik.setFieldTouched('storyCards', true);
        setTimeout(() => {
            formik.validateField('storyCards');
        }, 0);
    };

    const storyCards = Array.isArray(formik.values.storyCards) ? formik.values.storyCards : [];

    return (
        <div className="card mb-5 mb-xl-10">
            <div className="card-header border-0">
                <h3 className="fw-bolder m-0 my-5">{id ? 'Edit Add' : 'Create Add'}</h3>
            </div>
            <form onSubmit={formik.handleSubmit} noValidate className="form">
                <div className="card-body border-top p-9">
                    <Button variant="contained" onClick={handleOpenModal}>
                        Add Add Card
                    </Button>

                    {formik.touched.storyCards && formik.errors.storyCards && (
                        <div className="fv-help-block text-danger mt-2">
                            {formik.errors.storyCards as string}
                        </div>
                    )}

                    <div className="mt-4">
                        {storyCards.map(card => (
                            <Paper key={card.id} elevation={3} sx={{ p: 2, mb: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
                                <img
                                    src={card.bannerImage}
                                    alt="Add card"
                                    style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: '4px' }}
                                />
                                <Typography sx={{ flexGrow: 1, wordBreak: 'break-word' }}>
                                    {card.description}
                                </Typography>
                                <Box>
                                    <IconButton onClick={() => handleEditCard(card)}>
                                        <KTIcon iconName='pencil' className='fs-3' />
                                    </IconButton>
                                    <IconButton onClick={() => handleDeleteCard(card.id)}>
                                        <KTIcon iconName='trash' className='fs-3 text-danger' />
                                    </IconButton>
                                </Box>
                            </Paper>
                        ))}
                    </div>

                    {/* ✅ యాడ్ రిపీట్ కౌంట్ */}
                    <div className="mt-4">
                        <label className="form-label fw-bold">Number of times to show this Ad</label>
                        <input
                            type="number"
                            className="form-control form-control-lg form-control-solid"
                            min={1}
                            max={20}
                            value={formik.values.adRepeatCount}
                            onChange={formik.handleChange}
                            name="adRepeatCount"
                            onBlur={formik.handleBlur}
                        />
                        {formik.touched.adRepeatCount && formik.errors.adRepeatCount && (
                            <div className="fv-help-block text-danger mt-1">
                                {formik.errors.adRepeatCount as string}
                            </div>
                        )}
                    </div>

                    {/* ✅ ఎన్ని న్యూస్ తర్వాత యాడ్ */}
                    <div className="mt-4">
                        <label className="form-label fw-bold">Show Ad after how many News?</label>
                        <input
                            type="number"
                            className="form-control form-control-lg form-control-solid"
                            min={1}
                            max={20}
                            value={formik.values.newsInterval}
                            onChange={formik.handleChange}
                            name="newsInterval"
                            onBlur={formik.handleBlur}
                        />
                        {formik.touched.newsInterval && formik.errors.newsInterval && (
                            <div className="fv-help-block text-danger mt-1">
                                {formik.errors.newsInterval as string}
                            </div>
                        )}
                        <div className="text-muted mt-1">
                            Example: 5 means Ad will appear after every 5 news items.
                        </div>
                    </div>
                </div>
                <div
                    className="card-footer d-flex justify-content-end py-6 px-9"
                    style={{
                        position: "sticky",
                        bottom: 0,
                        color: "white",
                        background: "white",
                        zIndex: 100,
                    }}
                >
                    <button
                        className="btn me-4"
                        type="button"
                        disabled={loading}
                        onClick={() => navigate("/dashboard")}
                    >
                        Cancel
                        {loading && (
                            <span className="spinner-border spinner-border-sm align-middle ms-2"></span>
                        )}
                    </button>
                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={loading || !formik.isValid}
                    >
                        {!loading ? "Save" : "Please wait..."}
                        {loading && (
                            <span className="spinner-border spinner-border-sm align-middle ms-2"></span>
                        )}
                    </button>
                </div>
            </form>

            <SimpleStoryCardModal
                open={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSave={handleSaveCard}
                cardToEdit={cardToEdit}
            />
        </div>
    );
};

export default AddCardsForm;
