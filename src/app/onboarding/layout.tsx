export default function OnboardingLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen bg-background flex flex-col items-center py-12 px-6 sm:px-12">
            <div className="w-full max-w-xl">
                {children}
            </div>
        </div>
    );
}
