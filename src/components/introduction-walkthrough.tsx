"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight, X, Library, MessageCircle, BookOpen, Plus, Dumbbell, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { WALKTHROUGH_SLIDES, WALKTHROUGH_ICONS } from "@/constants/walkthrough";

interface IntroductionWalkthroughProps {
    onComplete: () => void;
    onSkip: () => void;
}

const ICON_MAP = {
    Library,
    MessageCircle,
    BookOpen,
    Plus,
    Dumbbell,
    Sparkles
} as const;

export function IntroductionWalkthrough({ onComplete, onSkip }: IntroductionWalkthroughProps) {
    const [currentSlide, setCurrentSlide] = useState(0);
    const [direction, setDirection] = useState(0); // -1 for left, 1 for right

    const totalSlides = WALKTHROUGH_SLIDES.length;
    const isLastSlide = currentSlide === totalSlides - 1;
    const isFirstSlide = currentSlide === 0;

    const goToSlide = (index: number, dir: number) => {
        setDirection(dir);
        setCurrentSlide(index);
    };

    const nextSlide = () => {
        if (currentSlide < totalSlides - 1) {
            goToSlide(currentSlide + 1, 1);
        }
    };

    const prevSlide = () => {
        if (currentSlide > 0) {
            goToSlide(currentSlide - 1, -1);
        }
    };

    const handleDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        const swipeThreshold = 50;
        if (info.offset.x > swipeThreshold && !isFirstSlide) {
            prevSlide();
        } else if (info.offset.x < -swipeThreshold && !isLastSlide) {
            nextSlide();
        }
    };

    const handleComplete = () => {
        onComplete();
    };

    const handleSkip = () => {
        onSkip();
    };

    const slide = WALKTHROUGH_SLIDES[currentSlide];

    // Prevent rendering on server
    if (typeof document === "undefined") return null;

    const slideVariants = {
        enter: (direction: number) => ({
            x: direction > 0 ? "100%" : "-100%",
            opacity: 0
        }),
        center: {
            x: 0,
            opacity: 1
        },
        exit: (direction: number) => ({
            x: direction > 0 ? "-100%" : "100%",
            opacity: 0
        })
    };

    return createPortal(
        <div className="fixed inset-0 z-[300] flex items-center justify-center">
            {/* Glassmorphism Backdrop */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 bg-black/60 backdrop-blur-xl"
            />

            {/* Main Modal Container */}
            <div className="relative w-full h-full max-w-2xl mx-auto flex flex-col p-6 sm:p-8 bg-background md:h-[600px] md:rounded-3xl md:border md:border-white/10 md:bg-card md:overflow-hidden">
                {/* Skip/Close Button */}
                <div className="absolute top-6 right-6 z-10">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleSkip}
                        className="rounded-full bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground backdrop-blur-sm"
                    >
                        <X className="w-5 h-5" />
                    </Button>
                </div>

                {/* Slide Content Area */}
                <div className="flex-1 flex items-center justify-center overflow-hidden">
                    <AnimatePresence mode="wait" custom={direction}>
                        <motion.div
                            key={currentSlide}
                            custom={direction}
                            variants={slideVariants}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{
                                type: "tween",
                                duration: 0.15,
                                ease: "easeOut"
                            }}
                            drag="x"
                            dragConstraints={{ left: 0, right: 0 }}
                            dragElastic={0.2}
                            onDragEnd={handleDragEnd}
                            className="w-full h-full flex flex-col items-center justify-center px-4 py-8"
                        >
                            {/* Render based on slide type */}
                            {slide.type === 'icons-vertical' && (
                                <div className="space-y-8 max-w-md w-full">
                                    <div className="text-center space-y-2">
                                        <h2 className="text-4xl sm:text-5xl font-bold text-foreground">
                                            {slide.title}
                                        </h2>
                                        {slide.subtitle && (
                                            <p className="text-lg text-muted-foreground">{slide.subtitle}</p>
                                        )}
                                    </div>

                                    <div className="space-y-6">
                                        {slide.features?.map((feature, idx) => {
                                            const IconComponent = ICON_MAP[feature.icon as keyof typeof ICON_MAP];
                                            return (
                                                <motion.div
                                                    key={feature.icon}
                                                    initial={{ opacity: 0, y: 20 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: idx * 0.1 }}
                                                    className="flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-r from-muted/50 to-muted/30 border border-border/50 hover:border-primary/50 transition-colors"
                                                >
                                                    <div className="flex-shrink-0 w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                                                        <IconComponent className="w-7 h-7 text-primary" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <h3 className="font-semibold text-lg">{feature.label}</h3>
                                                        <p className="text-sm text-muted-foreground">{feature.description}</p>
                                                    </div>
                                                </motion.div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {slide.type === 'feature-highlight' && (
                                <div className="space-y-8 max-w-md w-full text-center">
                                    {slide.illustration && (
                                        <motion.div
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            transition={{ type: "spring", stiffness: 200, damping: 20 }}
                                            className="flex justify-center"
                                        >
                                            <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-primary/10 flex items-center justify-center">
                                                {(() => {
                                                    const IconComponent = ICON_MAP[slide.illustration as keyof typeof ICON_MAP];
                                                    return <IconComponent className="w-12 h-12 sm:w-16 sm:h-16 text-primary" />;
                                                })()}
                                            </div>
                                        </motion.div>
                                    )}

                                    <div className="space-y-3">
                                        <h2 className="text-4xl sm:text-5xl font-bold text-foreground">
                                            {slide.title}
                                        </h2>
                                        {slide.description && (
                                            <p className="text-lg text-muted-foreground leading-relaxed px-4">
                                                {slide.description}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}

                            {slide.type === 'completion' && (
                                <div className="space-y-8 max-w-md w-full text-center">
                                    <motion.div
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        transition={{ type: "spring", stiffness: 200, damping: 15 }}
                                        className="flex justify-center"
                                    >
                                        <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-primary/10 flex items-center justify-center">
                                            <span className="text-6xl sm:text-7xl font-black text-primary">L2</span>
                                        </div>
                                    </motion.div>

                                    <div className="space-y-4">
                                        <h2 className="text-5xl sm:text-6xl font-bold text-foreground">
                                            {slide.title}
                                        </h2>
                                        {slide.subtitle && (
                                            <p className="text-xl text-muted-foreground">{slide.subtitle}</p>
                                        )}
                                        {slide.description && (
                                            <p className="text-lg text-muted-foreground/80">{slide.description}</p>
                                        )}
                                    </div>

                                    <Button
                                        onClick={handleComplete}
                                        size="lg"
                                        className="w-full max-w-xs mx-auto h-14 text-lg font-bold rounded-full bg-primary hover:bg-primary/90 hover:scale-105 transition-transform"
                                    >
                                        Get Started
                                    </Button>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                </div>

                {/* Navigation Controls */}
                <div className="flex items-center justify-between gap-4 pt-8">
                    {/* Left Arrow */}
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={prevSlide}
                        disabled={isFirstSlide}
                        className={cn(
                            "rounded-full w-12 h-12 transition-all",
                            isFirstSlide
                                ? "opacity-0 pointer-events-none"
                                : "bg-muted/50 hover:bg-muted"
                        )}
                    >
                        <ChevronLeft className="w-6 h-6" />
                    </Button>

                    {/* Page Indicators */}
                    <div className="flex items-center gap-2">
                        {WALKTHROUGH_SLIDES.map((_, idx) => (
                            <button
                                key={idx}
                                onClick={() => goToSlide(idx, idx > currentSlide ? 1 : -1)}
                                className={cn(
                                    "h-2 rounded-full transition-all duration-300",
                                    currentSlide === idx
                                        ? "w-8 bg-primary"
                                        : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"
                                )}
                                aria-label={`Go to slide ${idx + 1}`}
                            />
                        ))}
                    </div>

                    {/* Right Arrow */}
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={nextSlide}
                        disabled={isLastSlide}
                        className={cn(
                            "rounded-full w-12 h-12 transition-all",
                            isLastSlide
                                ? "opacity-0 pointer-events-none"
                                : "bg-muted/50 hover:bg-muted"
                        )}
                    >
                        <ChevronRight className="w-6 h-6" />
                    </Button>
                </div>
            </div>
        </div>,
        document.body
    );
}
