import { Elysia } from 'elysia'
import { authRoutes } from './routes/auth.routes'


const app = new Elysia()
    .get('/health', () => 'OK')
    .use(authRoutes)
    .listen(process.env.PORT || 3001)


console.log(`Auth Service running on http://localhost:${process.env.PORT || 3001}`)