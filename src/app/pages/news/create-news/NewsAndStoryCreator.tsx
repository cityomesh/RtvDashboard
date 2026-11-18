// src/app/modules/news/NewsAndStoryCreator.tsx

import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { NewsFormDetails } from './NewsFormDetails';
import StoryCardsForm from './StoryCardsForm';
import AddCardsForm from './AddCardsForm';

const NewsAndStoryCreator: React.FC = () => {
    const location = useLocation();
    // ✅ Check for isAd state
    const initialTab = location.state?.isStory ? 'story' : 
                       location.state?.isAd ? 'add' : 'news';
    const [activeForm, setActiveForm] = useState<'news' | 'story' | 'add'>(initialTab);

    return (
        <div className="card">
            <div className="card-header border-0 pt-5">
                <div className="card-toolbar">
                    <ul className="nav nav-tabs nav-line-tabs nav-stretch fs-6 border-0">
                        <li className="nav-item">
                            <a
                                className={`nav-link ${activeForm === 'news' ? 'active' : ''}`}
                                onClick={() => setActiveForm('news')}
                                style={{ cursor: 'pointer' }}
                            >
                                News Article
                            </a>
                        </li>
                        <li className="nav-item">
                            <a
                                className={`nav-link ${activeForm === 'story' ? 'active' : ''}`}
                                onClick={() => setActiveForm('story')}
                                style={{ cursor: 'pointer' }}
                            >
                                Story
                            </a>
                        </li>
                        <li className="nav-item">
                            <a
                                className={`nav-link ${activeForm === 'add' ? 'active' : ''}`}
                                onClick={() => setActiveForm('add')}
                                style={{ cursor: 'pointer' }}
                            >
                                Ads
                            </a>
                        </li>
                    </ul>
                </div>
            </div>

            <div className="card-body">
                {activeForm === 'news' && <NewsFormDetails />}
                {activeForm === 'story' && <StoryCardsForm />}
                {activeForm === 'add' && <AddCardsForm />}
            </div>
        </div>
    );
};

export default NewsAndStoryCreator;
