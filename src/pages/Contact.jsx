import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, Send, CheckCircle, Loader2, Github, Twitter } from "lucide-react";
import { motion } from "framer-motion";

export default function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSending(true);

    try {
      await base44.integrations.Core.SendEmail({
        to: 'nox4me@gmail.com',
        subject: `יצירת קשר מ-${formData.name}: ${formData.subject}`,
        body: `
שם: ${formData.name}
אימייל: ${formData.email}
נושא: ${formData.subject}

הודעה:
${formData.message}
        `
      });

      setIsSent(true);
      setFormData({ name: '', email: '', subject: '', message: '' });
      
      setTimeout(() => setIsSent(false), 5000);
    } catch (error) {
      alert('שגיאה בשליחת ההודעה. נסה שוב מאוחר יותר.');
    }

    setIsSending(false);
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-stone-900">צור קשר</h1>
        <p className="text-stone-600">יש לך שאלה או הצעה? נשמח לשמוע ממך!</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Contact Form */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="border-b bg-stone-50">
            <CardTitle className="flex items-center gap-2 text-stone-800" dir="rtl">
              <Mail className="w-5 h-5" />
              שלח הודעה
            </CardTitle>
          </CardHeader>
          
          <CardContent className="p-6">
            {isSent ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-12 space-y-4"
              >
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
                <h3 className="text-xl font-bold text-stone-900">ההודעה נשלחה! ✓</h3>
                <p className="text-stone-600">נחזור אליך בהקדם האפשרי</p>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" dir="rtl">
                <div className="space-y-2">
                  <Label htmlFor="name">שם מלא</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    placeholder="השם שלך"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">אימייל</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    placeholder="email@example.com"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="subject">נושא</Label>
                  <Input
                    id="subject"
                    value={formData.subject}
                    onChange={(e) => handleChange('subject', e.target.value)}
                    placeholder="במה נוכל לעזור?"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="message">הודעה</Label>
                  <Textarea
                    id="message"
                    value={formData.message}
                    onChange={(e) => handleChange('message', e.target.value)}
                    placeholder="כתוב את ההודעה שלך כאן..."
                    rows={6}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSending}
                  className="w-full bg-stone-900 hover:bg-stone-800 gap-2"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      שולח...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      שלח הודעה
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Info Cards */}
        <div className="space-y-6">
          <Card className="border-0 shadow-lg">
            <CardContent className="p-6 space-y-4" dir="rtl">
              <h3 className="font-semibold text-stone-900 text-lg">פרטי התקשרות</h3>
              
              <div className="space-y-3 text-stone-600">
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-stone-400" />
                  <div>
                    <p className="font-medium">אימייל</p>
                    <a href="mailto:nox4me@gmail.com" className="text-sm hover:text-stone-900 dark:hover:text-white">
                      nox4me@gmail.com
                    </a>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-gradient-to-br from-stone-800 to-stone-900 text-white">
            <CardContent className="p-6 space-y-4" dir="rtl">
              <h3 className="font-semibold text-lg">עקוב אחרינו</h3>
              <p className="text-stone-300 text-sm">
                הישאר מעודכן בחדשות ועדכונים
              </p>
              
              <div className="flex gap-3">
                <a href="#" className="p-3 bg-white/10 hover:bg-white/20 rounded-lg transition-colors">
                  <Twitter className="w-5 h-5" />
                </a>
                <a href="#" className="p-3 bg-white/10 hover:bg-white/20 rounded-lg transition-colors">
                  <Github className="w-5 h-5" />
                </a>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-gradient-to-br from-amber-50 to-amber-100">
            <CardContent className="p-6" dir="rtl">
              <h3 className="font-semibold text-stone-900 mb-2">💡 טיפ</h3>
              <p className="text-sm text-stone-700">
                רוצה להוסיף תכונה חדשה? ספר לנו מה היית רוצה לראות באפליקציה ונשקול להוסיף אותה בעדכונים הבאים!
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center py-6 border-t dark:border-stone-800">
        <p className="text-sm text-stone-600 dark:text-stone-400">
          © 2026 VinylVault - כל הזכויות שמורות לאבירן מויאל
        </p>
      </div>
    </div>
  );
}