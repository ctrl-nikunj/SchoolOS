import { apiPool as pool } from '../../db/api'
import { v7 as uuidv7 } from 'uuid'
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt'

export async function registerSchool({ body, set }: any) {
  const { schoolName, name, adminEmail, adminPassword } = body

  try {
    const schoolId = uuidv7()
    const adminId = uuidv7()

    await pool.begin(async (tx) => {
      await tx`
        INSERT INTO schools (id, name, created_at)
        VALUES (${schoolId}, ${schoolName}, NOW())
      `

      const passwordHash = await Bun.password.hash(adminPassword)

      await tx`
        INSERT INTO users (id, school_id, name, email, password_hash, role, status)
        VALUES (${adminId}, ${schoolId}, ${name}, ${adminEmail}, ${passwordHash}, 'ADMIN', 'ACTIVE')
      `
    })

    set.status = 201
    return { message: 'School created, admin user registered' }
  } catch (e) {
    console.error(e)
    set.status = 500
    return { error: 'School registration failed' }
  }
}

export async function provisionUser({ body, set, request }: any) {
  const { email, role } = body
  const requester = request.user

  if (requester.role !== 'ADMIN') {
    set.status = 403
    return { error: 'Only ADMIN can create users' }
  }

  try {
    const userId = uuidv7();

    await pool`
      INSERT INTO users (id, school_id, email, role, status)
      VALUES (${userId}, ${requester.school_id}, ${email}, ${role}, 'PENDING')
    `

    const activationToken = crypto.randomUUID()
    const tokenId = uuidv7();

    await pool`
      INSERT INTO user_activations (id, user_id, token, expires_at, created_at)
      VALUES (${tokenId}, ${userId}, ${activationToken}, NOW() + INTERVAL '1 day', NOW())
    `

    await pool`
      INSERT INTO email_outbox (id, type, payload)
      VALUES (
        ${uuidv7()},
        'USER_ACTIVATION',
        ${JSON.stringify({ userId, email })}
      )
    `

    set.status = 201
    return {
      message: 'User provisioned'
    }
  } catch (e: any) {
    if (e.code === '23505') {
      set.status = 409
      return { error: 'User already exists' }
    }
    console.error(e)
    set.status = 500
    return { error: 'User registration failed' }
  }
}

export async function login({ body, set }: any) {
  const { email, password, school_id } = body

  const result = await pool`
    SELECT * FROM users WHERE email=${email} AND status='ACTIVE' AND school_id=${school_id}
  `

  if (result.length === 0) {
    set.status = 401
    return { error: 'Invalid credentials' }
  }

  const user = result[0]
  const valid = await Bun.password.verify(password, user.password_hash)

  if (!valid) {
    set.status = 401
    return { error: 'Invalid credentials' }
  }

  const accessToken = signAccessToken({
    sub: user.id,
    school_id: user.school_id,
    role: user.role
  })

  const refreshToken = signRefreshToken({ sub: user.id })

  await pool`
    INSERT INTO refresh_tokens (id, user_id, token, expires_at)
    VALUES (${uuidv7()}, ${user.id}, ${refreshToken}, NOW() + INTERVAL '7 days')
  `

  return { accessToken, refreshToken }
}

export async function logout({ body, set, request }: any) {
  const { refreshToken } = body
  const user = request.user

  await pool`
    DELETE FROM refresh_tokens
    WHERE token=${refreshToken} AND user_id=${user.sub}
  `

  set.status = 200
  return { message: 'Logged out successfully' }
}

export async function forgotPassword({ body, set }: any) {
  const { email, school_id } = body

  const users = await pool`
    SELECT id FROM users WHERE email=${email} AND status='ACTIVE' AND school_id=${school_id}
  `

  if (users.length === 0) {
    return { message: 'If the email exists, reset instructions were sent' }
  }

  await pool`
    DELETE FROM password_resets
    WHERE user_id=${users[0].id}
  `

  const resetId = uuidv7()
  const token = crypto.randomUUID()

  await pool`
    INSERT INTO password_resets (id, user_id, token, expires_at)
    VALUES (${resetId}, ${users[0].id}, ${token}, NOW() + INTERVAL '30 minutes')
  `

  return { message: 'If the email exists, reset instructions were sent' }
}

export async function resetPassword({ body, set }: any) {
  const { token, newPassword } = body

  const resets = await pool`
    SELECT * FROM password_resets
    WHERE token=${token} AND expires_at > NOW()
  `

  if (resets.length === 0) {
    set.status = 400
    return { error: 'Invalid or expired reset token' }
  }

  const reset = resets[0]
  const hash = await Bun.password.hash(newPassword)

  await pool.begin(async (tx) => {
    await tx`
      UPDATE users SET password_hash=${hash}
      WHERE id=${reset.user_id}
    `

    await tx`
      DELETE FROM password_resets WHERE id=${reset.id}
    `

    // 🔒 Force logout everywhere
    await tx`
      DELETE FROM refresh_tokens WHERE user_id=${reset.user_id}
    `
  })

  return { message: 'Password reset successful' }
}

export async function refresh({ body, set }: any) {
  const { refreshToken } = body

  const tokens = await pool`
  SELECT * FROM refresh_tokens
  WHERE token=${refreshToken} AND expires_at > NOW()
  `

  if (tokens.length === 0) {
    set.status = 401
    return { error: 'Invalid refresh token' }
  }

  const payload = verifyRefreshToken(refreshToken)

  const users = await pool`
    SELECT * FROM users WHERE id=${payload.sub} AND status='ACTIVE'
  `

  const user = users[0]

  if (!user) {
    set.status = 401
    return { error: 'Invalid refresh token' }
  }

  const accessToken = signAccessToken({
    sub: user.id,
    school_id: user.school_id,
    role: user.role
  })

  return { accessToken }
}

export async function activate({ body, set, params }: any) {
  const token = params.token
  const { password, name } = body

  const activations = await pool`
    SELECT * FROM user_activations
    WHERE token=${token} AND expires_at > NOW()
  `

  if (activations.length === 0) {
    set.status = 400
    return { error: 'Invalid or expired activation token' }
  }

  const activation = activations[0]

  const passwordHash = await Bun.password.hash(password)

  await pool.begin(async (tx) => {
    await tx`
      UPDATE users
      SET password_hash=${passwordHash}, name=${name}, status='ACTIVE'
      WHERE id=${activation.user_id}
    `

    await tx`
      DELETE FROM user_activations WHERE id=${activation.id}
    `
  })

  set.status = 200
  return { message: 'Account activated successfully' }
}

export async function bulkProvisionUsers({ body, set, request }: any) {
  const { role, users } = body
  const requester = request.user

  if (requester.role !== 'ADMIN') {
    set.status = 403
    return { error: 'Only ADMIN can provision users' }
  }

  if (!Array.isArray(users) || users.length === 0) {
    set.status = 400
    return { error: 'No users provided' }
  }

  const userRows = users.map((u: { name: string; email: string }) => ({
    id: uuidv7(),
    school_id: requester.school_id,
    email: u.email,
    name: u.name,
    role,
    status: 'PENDING'
  }))

  let results: { email: string; status: 'CREATED' | 'ALREADY_EXISTS' }[] = []

  await pool.begin(async (tx) => {
    /**
     * 1. Insert users (idempotent)
     * Only newly inserted users are returned
     */
    const insertedUsers = await tx`
      INSERT INTO users ${tx(userRows)}
      ON CONFLICT (school_id, email) DO NOTHING
      RETURNING id, email
    `

    const insertedEmailSet = new Set(
      insertedUsers.map((u: { email: string }) => u.email)
    )

    /**
     * 2. Create activation tokens ONLY for newly inserted users
     */
    if (insertedUsers.length > 0) {
      const activationRows = insertedUsers.map((u: { id: string }) => ({
        id: uuidv7(),
        user_id: u.id,
        token: crypto.randomUUID(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000)
      }))

      await tx`
        INSERT INTO user_activations ${tx(activationRows)}
        ON CONFLICT (user_id) DO NOTHING
      `
    }

    const emailJobs = insertedUsers.map((u: { id: string; email: string }) => ({
      id: uuidv7(),
      type: 'USER_ACTIVATION',
      payload: {
        userId: u.id,
        email: u.email
      }
    }))

    await tx`
      INSERT INTO email_outbox ${tx(emailJobs)}
    `

    /**
     * 3. Build deterministic response
     */
    results = users.map((u: { email: string }) => ({
      email: u.email,
      status: insertedEmailSet.has(u.email)
        ? 'CREATED'
        : 'ALREADY_EXISTS'
    }))
  })

  set.status = 201
  return {
    count: results.length,
    results
  }
}

export async function me({ user }: any) {
  const result = await pool`
    SELECT id, email, role, school_id, status
    FROM users
    WHERE id=${user.sub}
  `
  return { user: result[0] }
}
