'use client';

import { ThemeProvider } from '../hooks/useTheme';
import { WorkspaceProvider } from '../hooks/useWorkspace';
import { ToastProvider } from '../components/UI/Toast';
import { ConfirmProvider } from '../components/UI/ConfirmDialog';

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <ThemeProvider>
            <ToastProvider>
                <ConfirmProvider>
                    <WorkspaceProvider>
                        {children}
                    </WorkspaceProvider>
                </ConfirmProvider>
            </ToastProvider>
        </ThemeProvider>
    );
}
