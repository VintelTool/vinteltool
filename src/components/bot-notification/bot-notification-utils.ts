import { ToastPosition, TypeOptions } from 'react-toastify';
import { isDbotRTL } from '@/external/bot-skeleton/utils/workspace';
import { localize } from '@deriv-com/translations';

const getToastPosition = (): ToastPosition => (isDbotRTL() ? 'bottom-right' : 'bottom-left');

export type TNotificationContent = {
    message: string;
    primary_action?: TAction;
    closeToast?: () => void;
};

export type TAction = {
    label: string;
    onClick: (closeToast?: () => void) => void;
};

export type TNotificationStyle = {
    type: TypeOptions;
    position: ToastPosition;
    autoClose: number;
    hideProgressBar: boolean;
    closeOnClick: boolean;
    pauseOnHover: boolean;
    pauseOnFocusLoss: boolean;
    closeButton: boolean;
    className: string;
};

export enum NOTIFICATION_TYPE {
    BOT_IMPORT = 'BOT_IMPORT',
    BOT_DELETE = 'BOT_DELETE',
}

export const notification_message = () => ({
    bot_stop: localize('Bot stopped. Check Reports for contract history'),
    workspace_change: localize('Changes you make will not affect your running bot.'),
    block_delete: localize('You’ve just deleted a block.'),
    invalid_xml: localize('Your import failed due to an invalid file. Upload a complete file in XML format.'),
    [NOTIFICATION_TYPE.BOT_IMPORT]: localize('You’ve successfully imported a bot.'),
    [NOTIFICATION_TYPE.BOT_DELETE]: localize('You’ve successfully deleted a bot.'),
    strategy_conversion: localize('Save this strategy as an XML file from Deriv Bot for faster re-imports.'),
    google_drive_error: localize('Your session has expired. Please sign in again.'),
    xml_import_error: localize('Unsupported file format. Please import a valid XML file.'),
});

export type TThresholdStopType = 'profit' | 'loss';

export const getThresholdStopFromProfit = (
    profit: number,
    take_profit: number | null,
    stop_loss: number | null
): TThresholdStopType | null => {
    if (!Number.isFinite(profit)) return null;
    if (take_profit !== null && take_profit > 0 && profit >= take_profit - 0.001) return 'profit';
    if (stop_loss !== null && stop_loss > 0 && profit <= -stop_loss + 0.001) return 'loss';
    return null;
};

export const getThresholdStopType = (
    message: string | Error,
    variable_name?: string
): TThresholdStopType | null => {
    if (typeof message !== 'string') return null;

    const normalized_message = message.toLowerCase();
    const normalized_variable = variable_name?.toLowerCase() ?? '';

    if (normalized_variable.includes('profitthresholdreached')) return 'profit';
    if (normalized_variable.includes('lossthresholdreached')) return 'loss';
    if (
        /profit threshold (?:hit|reached|triggered)|target profit reached|profit target reached|take profit (?:hit|reached)/.test(
            normalized_message
        )
    ) {
        return 'profit';
    }
    if (
        /loss threshold (?:hit|reached|triggered)|stop loss (?:hit|reached|triggered)|loss limit reached/.test(
            normalized_message
        )
    ) {
        return 'loss';
    }

    return null;
};

export const isThresholdStopNotification = (message: string | Error, variable_name?: string): message is string =>
    getThresholdStopType(message, variable_name) !== null;

export const getNotificationStyle = (): TNotificationStyle => ({
    type: 'default',
    position: getToastPosition(),
    autoClose: 6000,
    hideProgressBar: true,
    closeOnClick: false,
    pauseOnHover: true,
    pauseOnFocusLoss: false,
    closeButton: true,
    className: '',
});
