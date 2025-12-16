import { Elysia, t } from 'elysia'
import { registerSchool, login, refresh, me, provisionUser, activate, logout, forgotPassword, resetPassword, bulkProvisionUsers } from '../controllers/auth.controller'
import { authGuard } from '../middleware/auth.guard'


export const authRoutes = new Elysia({ prefix: '/auth' })
    // School bootstrap (one-time, creates school + first ADMIN)
    .post(
        '/schools',
        registerSchool,
        {
            body: t.Object({
                schoolName: t.String(),
                name: t.String(),
                adminEmail: t.String({ format: 'email' }),
                adminPassword: t.String({ minLength: 6 })
            })
        }
    )
    // User registration (ADMIN-only)
    .post(
        '/users',
        provisionUser,
        {
            beforeHandle: authGuard,
            body: t.Object({
                email: t.String({ format: 'email' }),
                role: t.Union([
                    t.Literal('FACULTY'),
                    t.Literal('STUDENT'),
                    t.Literal('PARENT')
                ])
            })
        }
    )
    .post(
        '/login',
        login,
        {
            body: t.Object({
                email: t.String({ format: 'email' }),
                password: t.String(),
                school_id: t.String()
            })
        }
    )
    .post(
        '/refresh',
        refresh,
        {
            body: t.Object({
                refreshToken: t.String()
            })
        }
    )
    .post(
        '/activate',
        activate,
        {
            body: t.Object({
                token: t.String(),
                password: t.String({ minLength: 6 }),
                name: t.String()
            })
        }
    )
    .post(
        '/logout',
        logout,
        {
            beforeHandle: authGuard,
            body: t.Object({
                refreshToken: t.String()
            })
        }
    )
    .post(
        '/forgot-password',
        forgotPassword,
        {
            body: t.Object({
                email: t.String({ format: 'email' }),
                school_id: t.String()
            })
        }
    )
    .post(
        '/reset-password',
        resetPassword,
        {
            body: t.Object({
                token: t.String(),
                newPassword: t.String({ minLength: 6 })
            })
        }
    )
    .post(
        '/users/bulk',
        bulkProvisionUsers,
        {
            beforeHandle: authGuard,
            body: t.Object({
                role: t.Union([
                    t.Literal('FACULTY'),
                    t.Literal('STUDENT'),
                    t.Literal('PARENT')
                ]),
                users: t.Array(
                    t.Object({
                        name: t.String(),
                        email: t.String({ format: 'email' })
                    })
                )
            })
        }
    )

    .get('/me', me, { beforeHandle: authGuard })