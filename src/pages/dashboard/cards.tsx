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
import DashboardBotList from './bot-list/dashboard-bot-list';

type TCardProps = {
    is_mobile: boolean;
};

type TCardArray = {
    id: string;
    icon: React.ReactElement;
    content: React.ReactElement;
    callback: () => void;
};

const Cards = observer(({ is_mobile }: TCardProps) => {
    const { dashboard, load_modal, quick_strategy, google_drive, client } = useStore();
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

    const actions: TCardArray[] = [
        {
            id: 'my-computer',
            icon: <LucideIcon name='upload' height='38px' width='38px' />,
            content: <Localize i18n_default_text='My computer' />,
            callback: () => {
                openFileLoader();
                /* [AI] - Analytics event tracking removed - see migrate-docs/MONITORING_PACKAGES.md for re-implementation guide */
                /* [/AI] */
            },
        },
        {
            id: 'google-drive',
            icon: <LucideIcon name='cloud-upload' height='38px' width='38px' />,
            content: <Localize i18n_default_text='Google Drive' />,
            callback: () => {
                openGoogleDriveDialog();
                /* [AI] - Analytics event tracking removed - see migrate-docs/MONITORING_PACKAGES.md for re-implementation guide */
                /* [/AI] */
            },
        },
        {
            id: 'bot-builder',
            icon: <LucideIcon name='workflow' height='38px' width='38px' />,
            content: <Localize i18n_default_text='Bot Builder' />,
            callback: () => {
                setActiveTab(DBOT_TABS.BOT_BUILDER);
                /* [AI] - Analytics event tracking removed - see migrate-docs/MONITORING_PACKAGES.md for re-implementation guide */
                /* [/AI] */
            },
        },
        {
            id: 'quick-strategy',
            icon: <LucideIcon name='sparkles' height='38px' width='38px' />,
            content: <Localize i18n_default_text='Quick strategy' />,
            callback: () => {
                setActiveTab(DBOT_TABS.BOT_BUILDER);
                setFormVisibility(true);
                /* [AI] - Analytics event tracking removed - see migrate-docs/MONITORING_PACKAGES.md for re-implementation guide */
                /* [/AI] */
            },
        },
    ]
        // Hide the Google Drive tile when the feature isn't configured (no GD_* env vars).
        .filter(action => action.id !== 'google-drive' || is_google_drive_configured);

    return (
        <div className='tab__dashboard__table'>
            <div className='tab__dashboard__table__tiles' id='tab__dashboard__table__tiles'>
                {actions.map(({ icon, content, callback, id }) => (
                    <button
                        key={id}
                        type='button'
                        className='tab__dashboard__table__block'
                        id={id}
                        onClick={callback}
                    >
                        <span className='tab__dashboard__table__images' aria-hidden='true'>
                            {icon}
                        </span>
                        <Text
                            as='span'
                            className='tab__dashboard__table__label'
                            color='prominent'
                            size={is_mobile ? 'xxs' : 'xs'}
                        >
                            {content}
                        </Text>
                    </button>
                ))}
            </div>
            {client.is_logged_in && (
                <div className='tab__dashboard__banner'>
                    <strong>{localize('You are logged in.')}</strong>{' '}
                    {localize('Your trading workspace is ready.')}
                </div>
            )}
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
            <DashboardBotList />
        </div>
    );
});

export default Cards;
