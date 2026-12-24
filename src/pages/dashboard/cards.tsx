// @ts-nocheck — vendored bot code with known upstream type gaps; see AGENTS.md
// TODO: Complete MobX integration for popup functionality
// Some code is kept commented out pending popup integration
import React from 'react';
import { observer } from 'mobx-react-lite';
import { LucideIcon } from '@/components/icons/vintel-tool-icons';
import GoogleDrive from '@/components/load-modal/google-drive';
import Dialog from '@/components/shared_ui/dialog';
import MobileFullPageModal from '@/components/shared_ui/mobile-full-page-modal';
import Text from '@/components/shared_ui/text';
import { DBOT_TABS } from '@/constants/bot-contents';
import { useStore } from '@/hooks/useStore';
import { Localize, localize } from '@deriv-com/translations';
import { useDevice } from '@deriv-com/ui';
/* [AI] - Analytics event tracking removed - see migrate-docs/MONITORING_PACKAGES.md for re-implementation guide */
/* [/AI] */

type TCardProps = {
    is_mobile: boolean;
};

type TCardArray = {
    id: string;
    icon: React.ReactElement;
    content: React.ReactElement;
    description: string;
    callback: () => void;
};

const Cards = observer(({ is_mobile }: TCardProps) => {
    const { dashboard, load_modal, quick_strategy, google_drive } = useStore();
    const { toggleLoadModal, setActiveTabIndex } = load_modal;
    const { is_google_drive_configured } = google_drive;
    const { isDesktop } = useDevice();
    const { onCloseDialog, dialog_options, is_dialog_open, setActiveTab, setPreviewOnPopup } = dashboard;
    const { setFormVisibility } = quick_strategy;

    const openFileLoader = () => {
        toggleLoadModal();
        setActiveTabIndex(is_mobile ? 0 : 1);
        setActiveTab(DBOT_TABS.BOT_BUILDER);
    };

    const openGoogleDriveDialog = () => {
        const google_drive_tab_index = isDesktop ? 2 : 1;
        toggleLoadModal();
        setActiveTabIndex(google_drive_tab_index); // Google Drive tab index
        setActiveTab(DBOT_TABS.BOT_BUILDER);
    };

    // Tap ripple (all devices) and a light tilt that only runs with a mouse.
    const addRipple = (e: React.PointerEvent<HTMLButtonElement>) => {
        const card = e.currentTarget;
        const rect = card.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 2;
        const dot = document.createElement('span');
        dot.className = 'tab__dashboard__table__ripple';
        dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - rect.left - size / 2}px;top:${e.clientY - rect.top - size / 2}px`;
        card.appendChild(dot);
        window.setTimeout(() => dot.remove(), 650);
    };
    const tilt = (e: React.MouseEvent<HTMLButtonElement>) => {
        const card = e.currentTarget;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--ry', `${((e.clientX - rect.left) / rect.width - 0.5) * 10}deg`);
        card.style.setProperty('--rx', `${-((e.clientY - rect.top) / rect.height - 0.5) * 10}deg`);
    };
    const resetTilt = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.currentTarget.style.setProperty('--rx', '0deg');
        e.currentTarget.style.setProperty('--ry', '0deg');
    };

    const actions: TCardArray[] = [
        {
            id: 'my-computer',
            icon: <LucideIcon name='upload' height='22px' width='22px' />,
            content: <Localize i18n_default_text='My computer' />,
            description: localize('Import a saved bot file'),
            callback: () => {
                openFileLoader();
                /* [AI] - Analytics event tracking removed - see migrate-docs/MONITORING_PACKAGES.md for re-implementation guide */
                /* [/AI] */
            },
        },
        {
            id: 'google-drive',
            icon: <LucideIcon name='cloud-upload' height='22px' width='22px' />,
            content: <Localize i18n_default_text='Google Drive' />,
            description: localize('Import from your Drive'),
            callback: () => {
                openGoogleDriveDialog();
                /* [AI] - Analytics event tracking removed - see migrate-docs/MONITORING_PACKAGES.md for re-implementation guide */
                /* [/AI] */
            },
        },
        {
            id: 'bot-builder',
            icon: <LucideIcon name='workflow' height='22px' width='22px' />,
            content: <Localize i18n_default_text='Bot Builder' />,
            description: localize('Build a bot from scratch'),
            callback: () => {
                setActiveTab(DBOT_TABS.BOT_BUILDER);
                /* [AI] - Analytics event tracking removed - see migrate-docs/MONITORING_PACKAGES.md for re-implementation guide */
                /* [/AI] */
            },
        },
        {
            id: 'quick-strategy',
            icon: <LucideIcon name='sparkles' height='22px' width='22px' />,
            content: <Localize i18n_default_text='Quick Bot Builder' />,
            description: localize('Start from a ready setup'),
            callback: () => {
                setActiveTab(DBOT_TABS.BOT_BUILDER);
                setFormVisibility(true);
                /* [AI] - Analytics event tracking removed - see migrate-docs/MONITORING_PACKAGES.md for re-implementation guide */
                /* [/AI] */
            },
        },
        {
            id: 'free-bots',
            icon: <LucideIcon name='bot' height='22px' width='22px' />,
            content: <Localize i18n_default_text='Free Bots' />,
            description: localize('Run ready-made bots'),
            callback: () => {
                setActiveTab(DBOT_TABS.FREE_BOTS);
            },
        },
    ]
        // Hide the Google Drive tile when the feature isn't configured (no GD_* env vars).
        .filter(action => action.id !== 'google-drive' || is_google_drive_configured);

    return (
        <div className='tab__dashboard__table'>
            <div className='tab__dashboard__table__tiles' id='tab__dashboard__table__tiles'>
                {actions.map(({ icon, content, description, callback, id }) => (
                    <button
                        key={id}
                        type='button'
                        className='tab__dashboard__table__block'
                        id={id}
                        onClick={callback}
                        onPointerDown={addRipple}
                        onMouseMove={isDesktop ? tilt : undefined}
                        onMouseLeave={isDesktop ? resetTilt : undefined}
                    >
                        <Text as='span' className='tab__dashboard__table__label' color='prominent' size={is_mobile ? 'xs' : 's'} weight='bold'>
                            {content}
                        </Text>
                        <span className='tab__dashboard__table__images' aria-hidden='true'>{icon}</span>
                        <span className='tab__dashboard__table__desc'>{description}</span>
                        <span className='tab__dashboard__table__go'>
                            <Localize i18n_default_text='Configure' />
                            <LucideIcon name='arrow-right' height='16px' width='16px' />
                        </span>
                    </button>
                ))}
            </div>
            {!isDesktop ? (
                <Dialog
                    title={dialog_options.title}
                    is_visible={is_dialog_open}
                    onCancel={onCloseDialog}
                    is_mobile_full_width
                    className='dc-dialog__wrapper--google-drive'
                    has_close_icon
                >
                    <GoogleDrive />
                </Dialog>
            ) : (
                <MobileFullPageModal
                    is_modal_open={is_dialog_open}
                    className='load-strategy__wrapper'
                    header={localize('Load strategy')}
                    onClickClose={() => {
                        setPreviewOnPopup(false);
                        onCloseDialog();
                    }}
                    height_offset='80px'
                >
                    <div label='Google Drive' className='google-drive-label'>
                        <GoogleDrive />
                    </div>
                </MobileFullPageModal>
            )}
        </div>
    );
});

export default Cards;