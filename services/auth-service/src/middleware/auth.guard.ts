import { verifyAccessToken } from '../utils/jwt'


export function authGuard({ headers, set, request }: any) {
    const auth = headers.authorization
    if (!auth) {
        set.status = 401
        return { error: 'Unauthorized' }
    }


    try {
        const token = auth.replace('Bearer ', '')
        request.user = verifyAccessToken(token)
    } catch {
        set.status = 401
        return { error: 'Unauthorized' }
    }
}