import { sdk } from '@smoud/playable-sdk';


export function openStoreUrl(url?: string, opts?: { forceUrl?: boolean }): void {
    const storeUrl = url || (window as any).__STORE_URL__ || '';
    const forceUrl = !!(opts && opts.forceUrl);

    
    if (!forceUrl) {
        
        try {
            const anyWin = window as any;
            if (typeof anyWin.FbPlayableAd !== 'undefined' && typeof anyWin.FbPlayableAd.onCTAClick === 'function') {
                anyWin.FbPlayableAd.onCTAClick();
                return;
            }
        } catch (e) {  }

        
        try {
            const anyWin = window as any;
            if (typeof anyWin.dapi !== 'undefined' && typeof anyWin.dapi.openStoreUrl === 'function') {
                try { anyWin.dapi.openStoreUrl(storeUrl); } catch (e) {  }
                return;
            }
        } catch (e) {  }

        
        try {
            if (typeof (globalThis as any).mraid !== 'undefined' && typeof ((globalThis as any).mraid as any).open === 'function') {
                const doOpen = () => {
                    try { ((globalThis as any).mraid as any).open(storeUrl); } catch (e) {  }
                };
                try {
                    if (typeof ((globalThis as any).mraid as any).getState === 'function' && ((globalThis as any).mraid as any).getState() === 'loading') {
                        ((globalThis as any).mraid as any).addEventListener('ready', doOpen);
                    } else {
                        doOpen();
                    }
                } catch (e) {
                    
                    doOpen();
                }
                return;
            }
        } catch (e) {  }

        
        try {
            const anyWin = window as any;
            if (typeof anyWin.install === 'function') {
                try { anyWin.install(); } catch (e) {  }
                return;
            }
        } catch (e) {  }

        
        try {
            const anyWin = window as any;
            if (typeof anyWin.ExitApi !== 'undefined' && typeof anyWin.ExitApi.exit === 'function') {
                try { anyWin.ExitApi.exit(); } catch (e) {  }
                return;
            }
        } catch (e) {  }

        
        try {
            if (sdk && typeof (sdk as any).install === 'function') {
                try { (sdk as any).install(); } catch (e) {  }
                return;
            }
        } catch (e) {  }
    }

    
    try {
        let finalUrl = storeUrl;
        const anyWin = window as any;
        if (!finalUrl) {
            
            let platform = (anyWin as any).__PLATFORM__;
            if (!platform) {
                const ua = (navigator.userAgent || '').toLowerCase();
                platform = (ua.includes('iphone') || ua.includes('ipad')) ? 'ios' : 'android';
            }
            if (platform && platform.toLowerCase().includes('ios')) {
                if (typeof APP_STORE_URL !== 'undefined') finalUrl = APP_STORE_URL;
            } else {
                if (typeof GOOGLE_PLAY_URL !== 'undefined') finalUrl = GOOGLE_PLAY_URL;
            }
        }
        if (finalUrl) {
            window.open(finalUrl, '_blank');
        }
    } catch (err) {
        try { window.location.href = storeUrl; } catch (e) {  }
    }
}


export function installStore(): void {
    
    try {
        const anyWin = window as any;
        if (typeof anyWin.install === 'function') {
            try { anyWin.install(); } catch (e) {  }
            return;
        }
    } catch (e) {  }

    
    try {
        if (sdk && typeof (sdk as any).install === 'function') {
            try { (sdk as any).install(); } catch (e) {  }
            return;
        }
    } catch (e) {  }

    
    openStoreUrl();
}
