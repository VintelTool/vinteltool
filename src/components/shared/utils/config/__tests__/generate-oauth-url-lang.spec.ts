/**
 * The template half of #804: the URL builder can append `lang`, but only if the
 * caller reads the language the app is actually rendering in.
 */
jest.mock('@deriv-com/translations', () => ({
    getInitialLanguage: jest.fn(() => 'EN'),
}));

jest.mock('@/services/derivws-accounts.service', () => ({
    DerivWSAccountsService: { getAuthenticatedWebSocketURL: jest.fn() },
}));

const buildAuthorizationUrl = jest.fn(async () => 'https://auth/login');
const buildSignUpUrl = jest.fn(async () => 'https://auth/signup');

jest.mock('@/external/deriv-core', () => ({
    buildAuthorizationUrl: (...args: unknown[]) => buildAuthorizationUrl(...(args as [])),
    buildSignUpUrl: (...args: unknown[]) => buildSignUpUrl(...(args as [])),
    getAuthInfo: jest.fn(() => null),
    parseReferralLink: jest.fn(() => null),
    parseLandingParams: jest.fn(() => null),
    resolveReferralViaProxy: jest.fn(async () => null),
}));

import { getInitialLanguage } from '@deriv-com/translations';
import { generateOAuthURL } from '../config';

describe('generateOAuthURL language', () => {
    const OLD_ENV = process.env.NEXT_PUBLIC_DERIV_APP_ID;
    const OLD_REDIRECT_URL = process.env.DERIV_REDIRECT_URL;
    const OLD_OAUTH_SCOPE = process.env.DERIV_OAUTH_SCOPE;

    beforeEach(() => {
        process.env.NEXT_PUBLIC_DERIV_APP_ID = '34hcV8bQLzHVDtLso8juw';
        (getInitialLanguage as jest.Mock).mockReturnValue('EN');
    });

    afterAll(() => {
        if (OLD_ENV === undefined) {
            delete process.env.NEXT_PUBLIC_DERIV_APP_ID;
        } else {
            process.env.NEXT_PUBLIC_DERIV_APP_ID = OLD_ENV;
        }
        if (OLD_REDIRECT_URL === undefined) {
            delete process.env.DERIV_REDIRECT_URL;
        } else {
            process.env.DERIV_REDIRECT_URL = OLD_REDIRECT_URL;
        }
        if (OLD_OAUTH_SCOPE === undefined) {
            delete process.env.DERIV_OAUTH_SCOPE;
        } else {
            process.env.DERIV_OAUTH_SCOPE = OLD_OAUTH_SCOPE;
        }
    });

    it.each(['ES', 'FR', 'PT'])('hands the login builder the app language %s', async (code) => {
        (getInitialLanguage as jest.Mock).mockReturnValue(code);
        await generateOAuthURL();
        expect(buildAuthorizationUrl).toHaveBeenCalledWith(expect.objectContaining({ lang: code }));
    });

    it('hands the sign-up builder the same language', async () => {
        (getInitialLanguage as jest.Mock).mockReturnValue('FR');
        await generateOAuthURL('registration');
        expect(buildSignUpUrl).toHaveBeenCalledWith(expect.objectContaining({ lang: 'FR' }));
    });

    it('still passes EN, so a login is never left to resolve its own language', async () => {
        await generateOAuthURL();
        expect(buildAuthorizationUrl).toHaveBeenCalledWith(expect.objectContaining({ lang: 'EN' }));
    });

    it('uses the configured callback URL and OAuth scope', async () => {
        process.env.DERIV_REDIRECT_URL = 'https://vinteltool.example';
        process.env.DERIV_OAUTH_SCOPE = 'trade';

        await generateOAuthURL();

        expect(buildAuthorizationUrl).toHaveBeenCalledWith(
            expect.objectContaining({
                redirectUri: 'https://vinteltool.example',
                scopes: 'trade',
            })
        );
    });

    it('defaults the OAuth scope to trade and the callback URL to the current origin', async () => {
        delete process.env.DERIV_REDIRECT_URL;
        delete process.env.DERIV_OAUTH_SCOPE;

        await generateOAuthURL();

        expect(buildAuthorizationUrl).toHaveBeenCalledWith(
            expect.objectContaining({
                redirectUri: window.location.origin,
                scopes: 'trade',
            })
        );
    });
});
