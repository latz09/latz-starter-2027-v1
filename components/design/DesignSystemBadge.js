'use client';
import { useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { isDesignHost } from '@/data/config/designHosts.mjs';

// Decided in the browser, so SiteShell never reads the request host (that
// would make every page dynamic). Server render and hydration: hidden; then
// shown on localhost and the preview host only (data/config/designHosts.mjs).
const subscribe = () => () => {};
const onDesignHost = () => isDesignHost(window.location.host);

const DesignSystemBadge = () => {
    const pathname = usePathname();
    const router = useRouter();
    const show = useSyncExternalStore(subscribe, onDesignHost, () => false);
    const isDesignPage = pathname === '/design';

    if (!show) return null;

    if (isDesignPage) {
        return (
            <button
                onClick={() => router.back()}
                className='fixed bottom-1 right-1 z-50 flex items-center gap-0.75 border border-primary bg-primary px-1.25 py-0.75 rounded text-white hover:bg-white hover:text-primary transition duration-300 text-caption'
            >
                ← go back
            </button>
        );
    }

    return (
        <Link
            href='/design'
            className='fixed bottom-1  right-1 z-50 flex items-center gap-0.75 bg-light hover:border hover:border-secondary px-1.25 py-0.75 rounded-full transition-all duration-200 group'
        >
            <span className='text-primary lg:text-2xl group-hover:text-secondary'>✦</span>
            <span className='max-w-0 text-caption overflow-hidden group-hover:max-w-xs transition-all text-primary duration-300 whitespace-nowrap'>
                design system
            </span>
        </Link>
    );
};

export default DesignSystemBadge;