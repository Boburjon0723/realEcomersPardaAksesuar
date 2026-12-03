import React, { useEffect, useState } from 'react';
import { Send, Phone, Instagram, MessageCircle, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../../hooks/useApp';
import { normalizeExternalUrl, normalizeTelegramUrl } from '../../utils/externalUrl';

const FloatingContacts = () => {
    const { settings } = useApp();
    const location = useLocation();
    // Telefonda 3 ta tugma mahsulot kartochkasidagi «savatga» tugmasini yopib qo'yardi —
    // shuning uchun mobil ekranda bitta tugmaga yig'iladi (sm+ da hammasi ko'rinadi).
    const [open, setOpen] = useState(false);
    useEffect(() => {
        setOpen(false);
    }, [location.pathname]);

    const hasAny = Boolean(settings.telegram_url || settings.phone || settings.instagram_url);
    if (!hasAny) return null;

    return (
        <div
            className="fixed z-30 flex flex-col items-end gap-2 sm:gap-3 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] right-[calc(0.75rem+env(safe-area-inset-right,0px))] sm:bottom-6 sm:right-6 md:bottom-8 md:right-8"
            aria-label="Contact shortcuts"
        >
            <div id="floating-contacts-list" className={`${open ? 'flex' : 'hidden'} sm:flex flex-col gap-2 sm:gap-3`}>
            {settings.telegram_url && (
                <a
                    href={normalizeTelegramUrl(settings.telegram_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 sm:w-12 sm:h-12 bg-[#0088cc] text-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 hover:shadow-xl transition-all duration-300"
                    title="Telegram"
                    aria-label="Telegram"
                >
                    <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                </a>
            )}

            {settings.phone && (
                <a
                    href={`tel:${settings.phone.replace(/\s/g, '')}`}
                    className="w-10 h-10 sm:w-12 sm:h-12 bg-[#25D366] text-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 hover:shadow-xl transition-all duration-300"
                    title="Phone"
                    aria-label="Phone"
                >
                    <Phone className="w-4 h-4 sm:w-5 sm:h-5" />
                </a>
            )}

            {settings.instagram_url && (
                <a
                    href={normalizeExternalUrl(settings.instagram_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 text-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 hover:shadow-xl transition-all duration-300"
                    title="Instagram"
                    aria-label="Instagram"
                >
                    <Instagram className="w-4 h-4 sm:w-5 sm:h-5" />
                </a>
            )}
            </div>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls="floating-contacts-list"
                aria-label={open ? 'Close contacts' : 'Contact us'}
                className="sm:hidden w-11 h-11 rounded-full bg-emerald-800 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform"
            >
                {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
            </button>
        </div>
    );
};

export default FloatingContacts;