// Every sentence the bot can send. Jev only picks a topic; it never writes text.
// `means` is what Jev reads. `button` is at most 20 characters, a LINE limit.
export const topics = {
  start: {
    means: "how to begin using the app, where to open it, whether sign-up is needed",
    button: { th: "เริ่มใช้อย่างไร", en: "How to start" },
    th: "เปิด https://athletelab.dev เลือก \"ฟิตเนส\" หรือ \"บ้าน\" แล้วกด \"เริ่มฝึก\" ครับ ใช้ได้เลยโดยไม่ต้องสมัคร",
    en: "Open https://athletelab.dev, choose Gym or Home, then tap Start workout. You don't need to sign up.",
  },
  price: {
    means: "whether the app is free or what it costs; not a refund, charge or payment problem",
    button: { th: "ราคา", en: "Price" },
    th: "ตอนนี้ใช้ฟรีครับ",
    en: "It is free to use right now.",
  },
  install: {
    means: "installing the app or adding it to the phone's home screen, or finding it in an app store",
    button: { th: "ติดตั้งลงมือถือ", en: "Install the app" },
    th: "iPhone: เปิดใน Safari กดแชร์ แล้วเลือก \"เพิ่มไปยังหน้าจอโฮม\" Android: เปิดใน Chrome กดเมนูสามจุด แล้วเลือกติดตั้งแอปหรือเพิ่มไปยังหน้าจอหลัก",
    en: "iPhone: open it in Safari, tap Share, then Add to Home Screen. Android: open it in Chrome, tap the three-dot menu, then choose Install app or Add to Home screen.",
  },
  offline: {
    means: "using the app or camera without internet",
    button: { th: "ใช้ตอนไม่มีเน็ต", en: "Use it offline" },
    th: "เปิดแอปตอนมีเน็ตก่อนหนึ่งครั้ง แล้วรอเครื่องหมายถูกสีเขียวด้านบน ถ้าจะใช้กล้องด้วย กดรูปคน แล้วกด \"เก็บกล้องไว้ใช้ออฟไลน์\"",
    en: "Open the app once while you are online and wait for the green tick at the top. To use the camera offline too, tap the person icon and save the camera for offline use.",
  },
  camera_count: {
    means: "the camera opens but does not see the person, or counts reps wrongly or not at all",
    button: { th: "กล้องไม่นับ", en: "Camera won't count" },
    th: "วางเครื่องให้นิ่ง ถอยให้เห็นข้อต่อที่ใช้ในท่านั้น และเพิ่มแสงครับ กล้องช่วยนับ 24 ท่า ถ้านับไม่ตรง แก้จำนวนเองก่อนบันทึกได้",
    en: "Keep the device still, step back until the joints you use in that move are in view, and add more light. The camera can count 24 moves. If the count is wrong, you can correct it before you save.",
  },
  camera_open: {
    means: "the camera does not open, shows black, or permission was refused",
    button: { th: "เปิดกล้องไม่ได้", en: "Camera won't open" },
    th: "อนุญาตกล้องให้ athletelab.dev ในการตั้งค่าเบราว์เซอร์ ปิดแอปอื่นที่ใช้กล้อง แล้วเปิดใหม่ครับ ครั้งแรกต้องมีเน็ตเพื่อโหลดตัวจับท่า",
    en: "Allow the camera for athletelab.dev in your browser settings, close other apps that use the camera, then open it again. The first time needs internet to download the movement tracker.",
  },
  camera_privacy: {
    means: "whether camera video is recorded, kept or uploaded",
    button: { th: "บันทึกวิดีโอไหม", en: "Is video saved?" },
    th: "ไม่บันทึกและไม่ส่งออกครับ ภาพจากกล้องประมวลผลในเครื่องของคุณ",
    en: "No. Video is not recorded or uploaded. Camera images are processed on your own device.",
  },
  backup: {
    means: "how to back up or export the training log",
    button: { th: "สำรองข้อมูล", en: "Back up my data" },
    th: "กดรูปคน เลือก \"ข้อมูลส่วนตัวและสำรองไฟล์\" แล้วกดส่งออก เก็บไฟล์ไว้ในที่ส่วนตัวครับ",
    en: "Tap the person icon, open the personal data and backup page, then export. Keep the file somewhere private.",
  },
  move_device: {
    means: "moving the log to a new or second phone or computer",
    button: { th: "ย้ายเครื่อง", en: "Move to a new device" },
    th: "ส่งออกไฟล์สำรองจากเครื่องเดิม แล้วเลือก \"นำเข้าไฟล์สำรอง\" ในเครื่องใหม่ครับ ไฟล์นี้จะแทนข้อมูลเดิมในเครื่องใหม่",
    en: "Export a backup file on your old device, then import it on the new one. The file replaces whatever is already on the new device.",
  },
  lost_history: {
    means: "the training log or records disappeared",
    button: { th: "ประวัติหาย", en: "My log is missing" },
    th: "เช็กว่าเปิดจากเบราว์เซอร์หรือไอคอนเดิม เพราะแต่ละที่อาจเก็บข้อมูลแยกกันครับ ถ้ามีไฟล์สำรองให้นำเข้าได้ ถ้าไม่มี เรากู้ให้ไม่ได้ เพราะประวัติอยู่ในเครื่องของคุณเท่านั้น",
    en: "Check that you opened the same browser or Home Screen icon as before, because each one may keep its own data. If you have a backup file, you can import it. Without one we can't recover the log, because it is stored only on your device.",
  },
  passcode: {
    means: "forgot the passcode that locks the data inside the app",
    button: { th: "ลืมรหัสในแอป", en: "Forgot my passcode" },
    th: "รหัสนี้กู้คืนไม่ได้ครับ ทีมงานก็เปิดข้อมูลให้ไม่ได้ ลบข้อมูลแล้วเริ่มใหม่ได้ แต่ข้อมูลเดิมในเครื่องจะหายถาวร ลองนึกรหัสให้ดีก่อน",
    en: "This passcode can't be recovered, and our team can't open your data either. You can delete the data and start again, but what is on the device will be gone for good. Try to remember the passcode first.",
  },
  delete_data: {
    means: "how the user can delete their own data or account",
    button: { th: "ลบข้อมูล", en: "Delete my data" },
    th: "กดรูปคน เลือก \"ข้อมูลส่วนตัวและสำรองไฟล์\" แล้ว \"ลบข้อมูลทั้งหมด\" ถ้าเคยเชื่อม Google ให้ลบบัญชี Athlete Lab ในหน้าเชื่อม iPhone ก่อน การลบกู้คืนไม่ได้ครับ",
    en: "Tap the person icon, open the personal data and backup page, then delete all data. If you connected Google, delete your Athlete Lab account on the iPhone connection page first. Deleting can't be undone.",
  },
  privacy: {
    means: "who can see personal data, where it is stored, whether it is sold or shared",
    button: { th: "ใครเห็นข้อมูล", en: "Who sees my data" },
    th: "ประวัติฝึก อาหาร และรูปอยู่ในเครื่องของคุณ ไม่มีโฆษณาหรือตัวติดตามครับ ถ้าเปิด \"เชื่อม iPhone ด้วย Google\" จะส่งชีพจรและสถานะการฝึกล่าสุดผ่าน Google อ่านต่อที่ https://athletelab.dev/privacy.html",
    en: "Your training log, meals and photos stay on your device. There are no ads or trackers. If you turn on Connect iPhone with Google, your latest heart rate and workout status are sent through Google. Read more: https://athletelab.dev/privacy.html",
  },
  heart_rate: {
    means: "live heart rate, AirPods, Apple Watch, Apple Health, breathing or HRV readings",
    button: { th: "AirPods และชีพจร", en: "AirPods, heart rate" },
    th: "ชีพจรสดต้องใช้แอป iPhone ซึ่งยังไม่เปิดให้โหลดทั่วไปครับ ตอนนี้กรอกชีพจรเองได้ แอปไม่ได้วัดการหายใจหรือ HRV แบบสด",
    en: "Live heart rate needs our iPhone app, which is not open to the public yet. For now you can type in your heart rate yourself. The app does not measure breathing or HRV live.",
  },
  coach_voice: {
    means: "the coach voice or sound: turning it on, no sound, changing it",
    button: { th: "เสียงโค้ช", en: "Coach voice" },
    th: "แตะรูปลำโพงด้านบน เลือก US Coach แล้วกด \"ทดลองฟัง\" ถ้าต้องการให้พูดระหว่างฝึก ให้เปิดตัวเลือกนั้นแล้วบันทึก เสียงอาจหยุดเมื่อล็อกจอครับ",
    en: "Tap the speaker icon at the top, choose US Coach and play the sample. To hear the coach during a workout, turn that option on and save. Sound may stop when the screen locks.",
  },
  language_units: {
    means: "changing the language, or kilograms and pounds",
    button: { th: "ภาษาและหน่วย", en: "Language and units" },
    th: "กด EN หรือ TH ด้านบนเพื่อเปลี่ยนภาษา ส่วน กก. หรือปอนด์ เลือกได้ในหน้าตั้งค่าการฝึกครับ",
    en: "Tap EN or TH at the top to change the language. Choose kg or lb in your training settings.",
  },
  no_equipment: {
    means: "training at home, or without some equipment",
    button: { th: "ไม่มีอุปกรณ์", en: "No equipment" },
    th: "เลือก \"บ้าน\" แล้วแตะ \"อุปกรณ์\" เอาสิ่งที่ไม่มีออกครับ แอปจะเลือกท่าที่ทำได้ให้",
    en: "Choose Home, tap Equipment and remove anything you don't have. The app will pick moves you can do.",
  },
  weight: {
    means: "how heavy to lift or how to choose a weight",
    button: { th: "ใช้น้ำหนักเท่าไร", en: "How much weight" },
    th: "เริ่มจากน้ำหนักเบาที่คุมท่าได้ตลอด และยังเหลือแรงทำต่อได้อีกครับ เจ็บหรือเวียนหัวให้หยุด ถ้ามีโรคประจำตัวหรือบาดเจ็บ ปรึกษาแพทย์ก่อน",
    en: "Start with a light weight you can control for the whole set, with a few reps still left in you. Stop if you feel pain or dizziness. If you have a health condition or an injury, ask a doctor first.",
  },
  pain: {
    means: "ordinary pain, soreness or an injury that is not an emergency",
    button: { th: "เจ็บหรือปวด", en: "Pain or soreness" },
    th: "หยุดท่านั้นก่อนครับ เราวินิจฉัยอาการหรือบอกว่าฝึกต่อได้หรือไม่ให้ไม่ได้ ถ้าปวดมาก บวม ชา หรือไม่ดีขึ้น ควรพบแพทย์หรือนักกายภาพบำบัด",
    en: "Stop that move first. We can't diagnose pain or tell you whether it is safe to keep training. If it is severe, swollen or numb, or doesn't get better, see a doctor or physical therapist.",
  },
  stuck: {
    means: "the app freezes, will not load, shows an error or is an old version",
    button: { th: "แอปค้างหรือรุ่นเก่า", en: "App is stuck" },
    th: "กดแถบ \"มีรุ่นใหม่ · กดเพื่ออัปเดต\" ถ้ามี แล้วปิดและเปิดใหม่ตอนมีเน็ตครับ อย่าล้างข้อมูลเว็บไซต์ เพราะประวัติฝึกจะหาย",
    en: "If you see the new version bar, tap it. Then close the app and open it again while online. Don't clear the website data, because that deletes your training log.",
  },
  hello: {
    means: "only a greeting, with no question",
    th: "สวัสดีครับ นี่คือระบบตอบอัตโนมัติของ Athlete Lab อยากให้ช่วยเรื่องไหนครับ",
    en: "Hello. This is Athlete Lab's automatic assistant. What can I help with?",
  },
  thanks: {
    means: "only thanks, or says the problem is solved, with no new question",
    th: "ยินดีครับ มีอะไรถามได้ตลอด",
    en: "You're welcome. Ask me any time.",
  },
};

export const menus = {
  camera: { button: { th: "กล้อง", en: "Camera" }, topics: ["camera_count", "camera_open", "camera_privacy"] },
  data: { button: { th: "ข้อมูลและสำรอง", en: "Data and backup" }, topics: ["backup", "move_device", "lost_history", "passcode", "delete_data", "privacy"] },
  training: { button: { th: "การฝึก", en: "Training" }, topics: ["start", "no_equipment", "weight", "pain", "coach_voice"] },
  heart: { button: { th: "ชีพจร/AirPods", en: "Heart rate" }, topics: ["heart_rate"] },
  app: { button: { th: "ตัวแอป", en: "The app" }, topics: ["price", "install", "offline", "language_units", "stuck"] },
};

export const say = {
  welcome: {
    th: "สวัสดีครับ นี่คือระบบตอบอัตโนมัติของ Athlete Lab ถามเรื่องการใช้แอปได้เลย หรือกด “ติดต่อเจ้าหน้าที่” เมื่อไรก็ได้ กรุณาอย่าส่งรหัสผ่านหรือข้อมูลสุขภาพ เรื่องส่วนตัวส่งอีเมล support@athletelab.dev ได้ ถ้าเป็นเหตุฉุกเฉินให้โทร 1669\n\nYou can write in English too.",
    en: "Hello. This is Athlete Lab's automatic assistant. Ask about using the app, or tap “Contact our team” at any time. Please don't send passwords or health details. For private matters, email support@athletelab.dev. In an emergency, call your local emergency number.",
  },
  danger: {
    th: "หยุดฝึกทันทีครับ ถ้าเจ็บหน้าอก หายใจลำบาก หมดสติหรือใกล้หมดสติ โทร 1669 เดี๋ยวนี้ ถ้าอยู่นอกประเทศไทยให้โทรเบอร์ฉุกเฉินของประเทศนั้น อย่ารอคำตอบในแชตนี้ เพราะเราไม่ใช่บริการฉุกเฉิน",
    en: "Stop exercising now. If you have chest pain or trouble breathing, or you fainted or feel about to faint, call your local emergency number now (1669 in Thailand). Don't wait for a reply here. We are not an emergency service.",
  },
  crisis: {
    th: "ขอบคุณที่บอกเรานะครับ เรื่องนี้สำคัญมาก ถ้าตอนนี้ไม่ปลอดภัย โทร 1669 หรือไปโรงพยาบาลใกล้ที่สุด ถ้าอยากคุยกับคนที่รับฟัง โทรสายด่วนสุขภาพจิต 1323 ถ้ามีคนที่ไว้ใจอยู่ใกล้ บอกเขาตอนนี้เลยครับ เราไม่ใช่บริการฉุกเฉิน",
    en: "Thank you for telling us. This matters. If you are not safe right now, call your local emergency number (1669 in Thailand) or go to the nearest hospital. In Thailand you can also call 1323, the mental health hotline. If someone you trust is near, tell them now. We are not an emergency service.",
  },
  // Nothing typed by a customer reaches Jev before they agree to this. The provider is named on the privacy page, not here.
  consent: {
    th: "ให้ระบบอัตโนมัติช่วยตอบไหมครับ ถ้าตกลง ข้อความที่คุณพิมพ์จะส่งให้ผู้ให้บริการภายนอกช่วยเลือกคำตอบ กรุณาอย่าพิมพ์ข้อมูลสุขภาพหรือรหัสผ่าน ถ้าไม่ตกลง เลือกเรื่องจากปุ่มหรือติดต่อเจ้าหน้าที่ได้\n\nรายละเอียด https://athletelab.dev/privacy.html",
    en: "May our automatic assistant help answer you? If you agree, what you type is sent to an outside service provider that helps choose the answer. Please don't type health details or passwords. If not, you can use the topic buttons or contact our team.\n\nDetails: https://athletelab.dev/privacy.html",
  },
  agreed: { th: "ขอบคุณครับ พิมพ์คำถามอีกครั้งได้เลย เปลี่ยนใจเมื่อไรก็พิมพ์ “ไม่ให้อ่าน”", en: "Thank you. Please type your question again. To change your mind, type “stop reading”." },
  refused: { th: "ได้ครับ ระบบจะไม่ส่งข้อความของคุณออกไปภายนอก เลือกเรื่องจากปุ่มได้เลย", en: "No problem. Your messages won't be sent to an outside provider. Choose a topic below." },
  // Added under every topic answer.
  unhappy: { th: "คำตอบยังไม่ตรงหรือยังไม่หายสงสัย กด “ติดต่อเจ้าหน้าที่” ได้เลยครับ", en: "Not what you needed? Tap “Contact our team”." },
  ask: { th: "ขอถามเพิ่มนิดครับ เป็นเรื่องไหนใกล้ที่สุด", en: "Just to check, which of these is closest?" },
  pick: { th: "เลือกเรื่องได้เลยครับ", en: "Choose a topic." },
  human: {
    th: "ส่งเรื่องให้เจ้าหน้าที่แล้วครับ จะตอบในแชตนี้เมื่อมีคนว่าง บอกเพิ่มได้ว่ากดอะไรแล้วเกิดอะไรขึ้น ใช้มือถือรุ่นไหน ถ้าสะดวกส่งอีเมลมาที่ support@athletelab.dev ได้เช่นกัน\n\nระหว่างรอ พิมพ์ “คุยกับบอต” เพื่อถามระบบอัตโนมัติต่อได้",
    en: "I've passed this to our team. Someone will reply in this chat when they are free. You can add what you tapped, what happened and which phone you use. You can also email support@athletelab.dev.\n\nWhile you wait, type “back to the bot” to keep using the automatic assistant.",
  },
  back: { th: "กลับมาคุยกับระบบอัตโนมัติแล้วครับ ถามได้เลย", en: "You're back with the automatic assistant. Go ahead and ask." },
};
export const labels = {
  person: { th: "ติดต่อเจ้าหน้าที่", en: "Contact our team" },
  bot: { th: "กลับไปคุยกับบอต", en: "Back to the bot" },
  more: { th: "เรื่องอื่น", en: "Other topics" },
  agree: { th: "ตกลง", en: "Agree" },
  refuse: { th: "ใช้ปุ่มเลือกเรื่อง", en: "Use buttons" },
};
