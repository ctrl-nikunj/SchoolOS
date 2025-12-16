import jwt, { Secret, SignOptions } from "jsonwebtoken";
import dotenv from "dotenv";
dotenv.config({ path: "../../.env" });

export function signAccessToken(payload: any) {
    const secret: Secret = process.env.JWT_ACCESS_SECRET as string;
    const options: SignOptions = {
        expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any,
    };
    return jwt.sign(payload, secret, options);
}

export function signRefreshToken(payload: any) {
    const secret: Secret = process.env.JWT_REFRESH_SECRET as string;
    const options: SignOptions = {
        expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any,
    };
    return jwt.sign(payload, secret, options);
}

export function verifyAccessToken(token: string) {
    return jwt.verify(token, process.env.JWT_ACCESS_SECRET!);
}

export function verifyRefreshToken(token: string) {
    return jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as any;
}
