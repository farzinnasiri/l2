import { Library, MessageCircle, BookOpen, Plus, Dumbbell, Sparkles } from "lucide-react";

export interface WalkthroughFeature {
    icon: string;
    label: string;
    description: string;
}

export interface WalkthroughSlide {
    id: string;
    title: string;
    subtitle?: string;
    description?: string;
    features?: WalkthroughFeature[];
    type: 'icons-vertical' | 'feature-highlight' | 'completion';
    illustration?: string;
}

export const WALKTHROUGH_SLIDES: WalkthroughSlide[] = [
    {
        id: 'navigation',
        title: 'Your Learning Hub',
        subtitle: 'Everything you need in one place',
        features: [
            {
                icon: 'Library',
                label: 'Library',
                description: 'Your growing vocabulary collection'
            },
            {
                icon: 'MessageCircle',
                label: 'Coach',
                description: 'Practice conversations with AI'
            },
            {
                icon: 'BookOpen',
                label: 'Daily Readings',
                description: 'Fresh, personalized reading content'
            }
        ],
        type: 'icons-vertical'
    },
    {
        id: 'add-term',
        title: 'Grow Your Vocabulary',
        description: 'Tap the + button to add new words and phrases. AI will generate context and translations instantly.',
        illustration: 'Plus',
        type: 'feature-highlight'
    },
    {
        id: 'practice',
        title: 'Practice Makes Perfect',
        description: 'Review with spaced repetition. Smart algorithms ensure you remember what you learn.',
        illustration: 'Dumbbell',
        type: 'feature-highlight'
    },
    {
        id: 'daily-readings',
        title: 'Daily Readings',
        description: 'Fresh content tailored to your level. Read authentic conversations, articles, and stories.',
        illustration: 'Sparkles',
        type: 'feature-highlight'
    },
    {
        id: 'ready',
        title: "You're Ready!",
        subtitle: 'Start your language learning journey',
        description: "Let's build your vocabulary together.",
        type: 'completion'
    }
];

/**
 * Icon mapping for dynamic rendering
 */
export const WALKTHROUGH_ICONS = {
    Library,
    MessageCircle,
    BookOpen,
    Plus,
    Dumbbell,
    Sparkles
} as const;
