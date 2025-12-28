// worker-email.js
// Lit la queue RabbitMQ "email_jobs" et envoie des mails

import amqp from 'amqplib';
import nodemailer from 'nodemailer';

const QUEUE_NAME = 'email_jobs';

async function connectRabbitWithRetry() {
  const rabbitUrl = process.env.RABBIT_URL || 'amqp://admin:secret@rabbitmq:5672';
  let attempt = 0;

  while (true) {
    try {
      attempt++;
      console.log(`🐇 [Worker] Tentative connexion RabbitMQ #${attempt} sur ${rabbitUrl}`);
      const connection = await amqp.connect(rabbitUrl);
      console.log('🐇 [Worker] Connecté à RabbitMQ ✅');
      return connection;
    } catch (err) {
      console.error('❌ [Worker] Connexion RabbitMQ échouée :', err.message);
      console.log('⏳ [Worker] Nouvelle tentative dans 5 secondes...');
      await new Promise((res) => setTimeout(res, 5000));
    }
  }
}

async function startWorker() {
  // 🔁 Connexion RabbitMQ avec retry
  const connection = await connectRabbitWithRetry();
  const channel = await connection.createChannel();
  await channel.assertQueue(QUEUE_NAME, { durable: true });

  console.log(`👂 [Worker] En écoute sur la queue "${QUEUE_NAME}"...`);

  // Transport SMTP (par défaut : Gmail)
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
    secure: false, // STARTTLS sur 587
    auth: {
      user: process.env.SMTP_USER, // ex: alphonse@gmail.com
      pass: process.env.SMTP_PASS  // mot de passe d’application
    }
  });

  // Petit test de connexion SMTP au démarrage
  try {
    await transporter.verify();
    console.log('✉️ [Worker] Connexion SMTP OK, prêt à envoyer des mails.');
  } catch (err) {
    console.error('❌ [Worker] Erreur SMTP (vérifie SMTP_USER / SMTP_PASS) :', err);
  }

  channel.consume(
    QUEUE_NAME,
    async (msg) => {
      if (!msg) return;

      let job;
      try {
        job = JSON.parse(msg.content.toString());
      } catch (err) {
        console.error('❌ [Worker] Message JSON invalide, on le jette :', err);
        // nack sans requeue pour éviter une boucle infinie
        channel.nack(msg, false, false);
        return;
      }

      console.log('📬 [Worker] Job reçu :', job);

      if (!job.email) {
        console.warn('⚠️ [Worker] Job sans email, on ignore.');
        channel.ack(msg);
        return;
      }

      const subject =
        job.subject || `Votre ticket #${job.ticketId ?? ''} a été créé`.trim();

      const text =
        job.text ||
        `Bonjour,

Votre ticket "${job.title ?? ''}" a bien été enregistré.

Ceci est un email automatique, merci de ne pas répondre.`;

      const mailOptions = {
        from: `"Support Tickets" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
        to: job.email,
        subject,
        text
      };

      try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ [Worker] Mail envoyé à ${job.email}`);
        channel.ack(msg);
      } catch (err) {
        console.error('❌ [Worker] Erreur lors de l’envoi du mail :', err);
        // Ici tu peux décider de requeue ou non.
        // Pour éviter les boucles infinies, on le jette :
        channel.nack(msg, false, false);
      }
    },
    { noAck: false }
  );

  // Gestion propre de l’arrêt
  process.on('SIGINT', async () => {
    console.log('🛑 [Worker] Arrêt...');
    await channel.close();
    await connection.close();
    process.exit(0);
  });
}

startWorker().catch((err) => {
  console.error('❌ [Worker] Erreur fatale :', err);
  process.exit(1);
});
