/** Future adapters may consume only authorized, provider-supported public APIs/exports. */
export interface ExternalActivity {provider:'leetcode'|'codechef';externalId:string;concepts:string[];completedAt:string;source:'authorized-api'|'owner-export'}
export interface ExternalLearningAdapter {
 readonly provider:ExternalActivity['provider'];
 readonly supportedScopes:readonly string[];
 readAuthorizedActivity(grant:{accountId:string;scopes:string[];expiresAt:string}):Promise<ExternalActivity[]>;
}
// No adapters, access tokens, password collection or automatic XP import are enabled.
export const externalLearningAdapters:ReadonlyMap<ExternalActivity['provider'],ExternalLearningAdapter>=new Map();
