import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

export const mailSender = async (email, title, body) => {
    if (process.env.NODE_ENV === "development" && !process.env.User_nodemailer) {
        console.log("Local signup OTP:", body);
        return "terminal";
    }

    const transporter = nodemailer.createTransport({
        service: "Gmail",
        auth: {
            user: process.env.User_nodemailer,
            pass: process.env.Pass_nodemailer,
        },
    });

    await transporter.sendMail({
        from: `"PinkClient" <${process.env.MAIL_user || process.env.User_nodemailer}>`,
        to: email,
        subject: title,
        html: body,
    });
    return "email";
};
