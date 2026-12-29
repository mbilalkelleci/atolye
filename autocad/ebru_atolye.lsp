;;; Ebru At\U+00F6lye \U+00B7 AutoCAD eklentisi (AutoLISP)
;;; Kaynak dosya: T\U+00FCrk\U+00E7e harflerle, UTF-8. yayinla.ps1 bunu autocad/ebru_atolye.lsp dosyas\U+0131na \U+00E7evirir
;;; (T\U+00FCrk\U+00E7e harfler \U+XXXX ka\U+00E7\U+0131\U+015F\U+0131na d\U+00F6n\U+00FC\U+015F\U+00FCr; b\U+00F6ylece her AutoCAD s\U+00FCr\U+00FCm\U+00FCnde do\U+011Fru g\U+00F6r\U+00FCn\U+00FCr).
;;; Komutlar: EA (men\U+00FC), EATEMIZLE, EAKATMAN, EADUVAR, EAKAPI, EAPENCERE, EAALAN, EAPAFTA, EAPDF, EALAZER,
;;;           EABIRIM, EAYARDIM, EAGUNCELLE
;;; Not: de\U+011Fi\U+015Fken ad\U+0131 olarak asla "t" ve "pi" kullanma (AutoLISP'te T ve PI sabittir).

(setq ea:surum "1.0.0")
(setq ea:site "https://mbilalkelleci.github.io/atolye/")

;;; ------------------------------------------------------------ ayarlar (kal\U+0131c\U+0131, kay\U+0131t defterinde)
(defun ea:ayar (ad vars / v)
  (setq v (getenv (strcat "EbruAtolye_" ad)))
  (if (and v (/= v "")) v vars))

(defun ea:ayar-yaz (ad deger)
  (setenv (strcat "EbruAtolye_" ad) deger)
  deger)

;;; ------------------------------------------------------------ metin ve say\U+0131 yard\U+0131mc\U+0131lar\U+0131
(defun ea:degistir (s eski yeni / i n r)
  (setq r "" n (strlen eski))
  (while (setq i (vl-string-search eski s))
    (setq r (strcat r (substr s 1 i) yeni)
          s (substr s (+ i n 1))))
  (strcat r s))

(defun ea:r (v) (rtos (if v v 0.0) 2 4))

;; 20.0 -> "20", 12.5 -> "12.5"
(defun ea:sayi-yaz (x / s)
  (setq s (rtos x 2 4))
  (if (vl-string-search "." s)
    (progn
      (while (= (substr s (strlen s)) "0") (setq s (substr s 1 (1- (strlen s)))))
      (if (= (substr s (strlen s)) ".") (setq s (substr s 1 (1- (strlen s)))))))
  (if (= s "") "0" s))

;; Say\U+0131 sorar; Enter \U+00F6nceki de\U+011Feri korur. Ondal\U+0131k i\U+00E7in nokta da virg\U+00FCl de olur.
(defun ea:sor-sayi (soru ad vars sifir / s v tamam)
  (setq vars (atof (ea:ayar ad (rtos vars 2 4))))
  (while (not tamam)
    (setq s (getstring (strcat "\n" soru " <" (ea:sayi-yaz vars) ">: ")))
    (cond
      ((= s "") (setq v vars tamam T))
      ((and (setq v (distof (ea:degistir s "," ".") 2))
            (or (> v 0) (and sifir (= v 0))))
       (setq tamam T))
      (T (princ "\nBir say\U+0131 yaz (ondal\U+0131k i\U+00E7in nokta ya da virg\U+00FCl)."))))
  (ea:ayar-yaz ad (rtos v 2 4))
  v)

;; secenekler: "Evet Hayir" gibi (b\U+00FCy\U+00FCk harfler k\U+0131saltmad\U+0131r)
(defun ea:sor-secenek (soru ad secenekler vars / v)
  (setq vars (ea:ayar ad vars))
  (initget secenekler)
  (setq v (getkword (strcat "\n" soru " [" (ea:degistir secenekler " " "/") "] <" vars ">: ")))
  (if (null v) (setq v vars))
  (ea:ayar-yaz ad v)
  v)

(defun ea:evet (soru ad vars)
  (= (ea:sor-secenek soru ad "Evet Hayir" vars) "Evet"))

(defun ea:sor-metin (soru ad vars / s)
  (setq vars (ea:ayar ad vars))
  (setq s (getstring T (strcat "\n" soru (if (/= vars "") (strcat " <" vars ">") "") ": ")))
  (if (= s "") (setq s vars))
  (ea:ayar-yaz ad s)
  s)

;;; ------------------------------------------------------------ \U+00E7izim birimi
(defun ea:birim (/ b u)
  (setq b (ea:ayar "birim" ""))
  (if (= b "")
    (progn
      (setq u (getvar "INSUNITS"))
      (setq b (cond ((= u 4) "mm") ((= u 6) "m") (T "cm")))))
  b)

;; cm -> \U+00E7izim birimi
(defun ea:cm (x / b)
  (setq b (ea:birim))
  (cond ((= b "mm") (* x 10.0)) ((= b "m") (* x 0.01)) (T (* x 1.0))))

;; \U+00E7izim birimi -> mm \U+00E7arpan\U+0131
(defun ea:mm-carpan (/ b)
  (setq b (ea:birim))
  (cond ((= b "mm") 1.0) ((= b "m") 1000.0) (T 10.0)))

(defun c:EABIRIM (/ v simdi)
  (setq simdi (ea:birim))
  (initget "Santimetre MIlimetre MEtre")
  (setq v (getkword (strcat "\n\U+00C7izimde 1 birim neye e\U+015Fit? [Santimetre/MIlimetre/MEtre] <" simdi ">: ")))
  (cond
    ((= v "Santimetre") (ea:ayar-yaz "birim" "cm"))
    ((= v "MIlimetre") (ea:ayar-yaz "birim" "mm"))
    ((= v "MEtre") (ea:ayar-yaz "birim" "m"))
    (T (ea:ayar-yaz "birim" simdi)))
  (princ (strcat "\n\U+00C7izim birimi: " (ea:birim) ". De\U+011Fi\U+015Ftirmek i\U+00E7in EABIRIM yaz."))
  (princ))

(defun ea:birim-sor ()
  (if (= (ea:ayar "birim" "") "") (c:EABIRIM)))

;;; ------------------------------------------------------------ geri alma ve hata yakalama
(defun ea:geri-ac ()
  (if (= (logand (getvar "UNDOCTL") 3) 1)
    (progn (command "_.UNDO" "_Begin") (setq ea:geri-acik T))))

(defun ea:geri-kapat ()
  (if ea:geri-acik
    (progn (command "_.UNDO" "_End") (setq ea:geri-acik nil))))

(defun ea:toparla ()
  (if ea:eski-echo (setvar "CMDECHO" ea:eski-echo))
  (if ea:eski-osnap (setvar "OSMODE" ea:eski-osnap))
  (if ea:eski-arkaplan (setvar "BACKGROUNDPLOT" ea:eski-arkaplan))
  (setq *error* ea:eski-hata
        ea:eski-echo nil ea:eski-osnap nil ea:eski-arkaplan nil))

(defun ea:hata (msg)
  (if ea:geri-acik
    (progn
      (if command-s (command-s "_.UNDO" "_End") (command "_.UNDO" "_End"))
      (setq ea:geri-acik nil)))
  (ea:toparla)
  (if (not (member msg '("Function cancelled" "quit / exit abort" "console break")))
    (princ (strcat "\n[Ebru At\U+00F6lye] Bir sorun oldu: " msg
                   "\nYap\U+0131lan de\U+011Fi\U+015Fikli\U+011Fi geri almak i\U+00E7in U yaz\U+0131p Enter'a bas.")))
  (princ))

(defun ea:basla ()
  (setq ea:eski-hata *error*
        *error* ea:hata
        ea:eski-echo (getvar "CMDECHO")
        ea:eski-osnap (getvar "OSMODE"))
  (setvar "CMDECHO" 0)
  (ea:geri-ac))

(defun ea:bitir ()
  (ea:geri-kapat)
  (ea:toparla)
  (princ))

;;; ------------------------------------------------------------ geometri (2B)
(defun ea:dxf (kod ed) (cdr (assoc kod ed)))
(defun ea:p2 (p) (list (car p) (cadr p)))
(defun ea:p3 (p) (list (car p) (cadr p) 0.0))
(defun ea:art (p q) (list (+ (car p) (car q)) (+ (cadr p) (cadr q))))
(defun ea:eks (p q) (list (- (car p) (car q)) (- (cadr p) (cadr q))))
(defun ea:carp (p k) (list (* (car p) k) (* (cadr p) k)))
(defun ea:nokta (p q) (+ (* (car p) (car q)) (* (cadr p) (cadr q))))
(defun ea:capraz (p q) (- (* (car p) (cadr q)) (* (cadr p) (car q))))
(defun ea:yon (a) (list (cos a) (sin a)))
(defun ea:sol (a) (list (- (sin a)) (cos a)))

;;; ------------------------------------------------------------ nesne olu\U+015Fturma
(defun ea:katman (ad renk kalinlik)
  (if (null (tblsearch "LAYER" ad))
    (entmake (list '(0 . "LAYER") '(100 . "AcDbSymbolTableRecord") '(100 . "AcDbLayerTableRecord")
                   (cons 2 ad) '(70 . 0) (cons 62 renk) '(6 . "Continuous") (cons 370 kalinlik))))
  ad)

(defun ea:cizgi (p q katman yuk / d)
  (setq d (list '(0 . "LINE") (cons 8 katman) (cons 10 (ea:p3 p)) (cons 11 (ea:p3 q))))
  (if (and yuk (> yuk 0)) (setq d (append d (list (cons 39 yuk)))))
  (entmake d))

(defun ea:cokcizgi (pts kapali katman ek)
  (entmake (append (list '(0 . "LWPOLYLINE") '(100 . "AcDbEntity") (cons 8 katman) '(100 . "AcDbPolyline")
                         (cons 90 (length pts)) (cons 70 (if kapali 1 0)))
                   (mapcar '(lambda (p) (list 10 (car p) (cadr p))) pts)
                   ek)))

(defun ea:yazi-stili ()
  (if (null (tblsearch "STYLE" "EA"))
    (entmake '((0 . "STYLE") (100 . "AcDbSymbolTableRecord") (100 . "AcDbTextStyleTableRecord")
               (2 . "EA") (70 . 0) (40 . 0.0) (41 . 1.0) (50 . 0.0) (71 . 0) (42 . 2.5)
               (3 . "arial.ttf") (4 . ""))))
  "EA")

;; hiza: 0 sol alt, 1 tam orta
(defun ea:yazi (p h s katman hiza)
  (entmake (append (list '(0 . "TEXT") (cons 8 katman) (cons 10 (ea:p3 p)) (cons 40 h) (cons 1 s)
                         (cons 7 (ea:yazi-stili)))
                   (if (= hiza 1) (list '(72 . 1) '(73 . 2) (cons 11 (ea:p3 p))) nil))))

;;; ============================================================ 1) \U+00C7\U+0130Z\U+0130M\U+0130 TEM\U+0130ZLE
(defun ea:nokta-yaz (p)
  (strcat (ea:r (car p)) "," (ea:r (cadr p)) "," (ea:r (caddr p))))

;; Ayn\U+0131 katmanda ayn\U+0131 geometri = ayn\U+0131 anahtar. Tan\U+0131nmayan t\U+00FCrler i\U+00E7in nil.
(defun ea:anahtar (ed / tip k a b)
  (setq tip (ea:dxf 0 ed) k (strcat tip "|" (ea:dxf 8 ed) "|"))
  (cond
    ((= tip "LINE")
     (setq a (ea:nokta-yaz (ea:dxf 10 ed)) b (ea:nokta-yaz (ea:dxf 11 ed)))
     (strcat k (if (< a b) (strcat a "|" b) (strcat b "|" a))))
    ((= tip "CIRCLE")
     (strcat k (ea:nokta-yaz (ea:dxf 10 ed)) "|" (ea:r (ea:dxf 40 ed))))
    ((= tip "ARC")
     (strcat k (ea:nokta-yaz (ea:dxf 10 ed)) "|" (ea:r (ea:dxf 40 ed)) "|"
             (ea:r (ea:dxf 50 ed)) "|" (ea:r (ea:dxf 51 ed))))
    ((= tip "POINT") (strcat k (ea:nokta-yaz (ea:dxf 10 ed))))
    ((= tip "LWPOLYLINE")
     (strcat k (itoa (ea:dxf 70 ed)) "|"
             (apply 'strcat
                    (mapcar '(lambda (g)
                               (cond ((= (car g) 10) (strcat (ea:r (cadr g)) "," (ea:r (caddr g)) ";"))
                                     ((= (car g) 42) (strcat "b" (ea:r (cdr g)) ";"))
                                     (T "")))
                            ed))))
    ((= tip "TEXT")
     (strcat k (ea:nokta-yaz (ea:dxf 10 ed)) "|" (ea:r (ea:dxf 40 ed)) "|" (ea:dxf 1 ed)))
    ((= tip "INSERT")
     (strcat k (ea:dxf 2 ed) "|" (ea:nokta-yaz (ea:dxf 10 ed)) "|" (ea:r (ea:dxf 50 ed)) "|"
             (ea:r (ea:dxf 41 ed)) "|" (ea:r (ea:dxf 42 ed))))
    (T nil)))

(defun ea:bos-mu (ed / tip)
  (setq tip (ea:dxf 0 ed))
  (cond
    ((= tip "LINE") (< (distance (ea:dxf 10 ed) (ea:dxf 11 ed)) 1.0e-8))
    ((or (= tip "CIRCLE") (= tip "ARC")) (< (ea:dxf 40 ed) 1.0e-8))
    ((or (= tip "TEXT") (= tip "MTEXT")) (= (ea:degistir (ea:dxf 1 ed) " " "") ""))
    ((= tip "LWPOLYLINE") (< (ea:dxf 90 ed) 2))
    (T nil)))

(defun ea:z-var (ed / tip z)
  (setq tip (ea:dxf 0 ed))
  (cond
    ((= tip "LINE")
     (or (not (equal (caddr (ea:dxf 10 ed)) 0.0 1.0e-9))
         (not (equal (caddr (ea:dxf 11 ed)) 0.0 1.0e-9))))
    ((= tip "LWPOLYLINE")
     (setq z (ea:dxf 38 ed))
     (and z (not (equal z 0.0 1.0e-9))))
    ((member tip '("CIRCLE" "ARC" "TEXT" "MTEXT" "INSERT" "POINT"))
     (not (equal (caddr (ea:dxf 10 ed)) 0.0 1.0e-9)))
    (T nil)))

(defun ea:z0 (p) (list (car p) (cadr p) 0.0))

(defun ea:z-sifirla (ed / tip)
  (setq tip (ea:dxf 0 ed))
  (cond
    ((= tip "LINE")
     (setq ed (subst (cons 10 (ea:z0 (ea:dxf 10 ed))) (assoc 10 ed) ed)
           ed (subst (cons 11 (ea:z0 (ea:dxf 11 ed))) (assoc 11 ed) ed)))
    ((= tip "LWPOLYLINE")
     (setq ed (subst (cons 38 0.0) (assoc 38 ed) ed)))
    (T
     (setq ed (subst (cons 10 (ea:z0 (ea:dxf 10 ed))) (assoc 10 ed) ed))
     (if (and (= tip "TEXT") (assoc 11 ed))
       (setq ed (subst (cons 11 (ea:z0 (ea:dxf 11 ed))) (assoc 11 ed) ed)))))
  (entmod ed))

(defun c:EATEMIZLE (/ ss i n e ed liste onceki kopya sifir zli duz kop-sil z-sil purge-sil k c)
  (princ "\nEbru At\U+00F6lye \U+00B7 \U+00C7izimi temizle")
  (prompt "\nTemizlenecek nesneleri se\U+00E7 (t\U+00FCm \U+00E7izim i\U+00E7in hi\U+00E7bir \U+015Fey se\U+00E7meden Enter): ")
  (setq ss (ssget))
  (if (null ss) (setq ss (ssget "_X" (list (cons 410 (getvar "CTAB"))))))
  (if (null ss)
    (alert "\U+00C7izim bo\U+015F g\U+00F6r\U+00FCn\U+00FCyor.")
    (progn
      (setq kop-sil (ea:evet "\U+00DCst \U+00FCste binmi\U+015F kopyalar ve s\U+0131f\U+0131r uzunluklu \U+00E7izgiler silinsin mi?" "tem-kopya" "Evet")
            z-sil (ea:evet "Y\U+00FCkseklikler s\U+0131f\U+0131rlans\U+0131n m\U+0131 (Z = 0)? \U+00C7izimde 3B model varsa Hayir de" "tem-z" "Hayir")
            purge-sil (ea:evet "Kullan\U+0131lmayan katman, blok ve stiller silinsin mi?" "tem-purge" "Evet"))
      (ea:basla)
      (setq i 0 n (sslength ss) kopya 0 sifir 0 zli 0 duz 0 liste nil)
      (while (< i n)
        (setq e (ssname ss i) ed (entget e) i (1+ i))
        (cond
          ((and kop-sil (ea:bos-mu ed))
           (entdel e)
           (setq sifir (1+ sifir)))
          (T
           (if (ea:z-var ed)
             (progn
               (setq zli (1+ zli))
               (if (and z-sil (ea:z-sifirla ed))
                 (setq duz (1+ duz) ed (entget e)))))
           (if (and kop-sil (setq k (ea:anahtar ed)))
             (setq liste (cons (cons k e) liste))))))
      (if kop-sil
        (progn
          (setq liste (vl-sort liste '(lambda (a b) (< (car a) (car b)))) onceki nil)
          (foreach c liste
            (if (and onceki (= (car c) onceki))
              (progn (entdel (cdr c)) (setq kopya (1+ kopya)))
              (setq onceki (car c))))))
      (if purge-sil (repeat 3 (command "_.-PURGE" "_All" "*" "_No")))
      (ea:bitir)
      (alert (strcat "Temizlik bitti (" (itoa n) " nesneye bak\U+0131ld\U+0131):\n\n"
                     (if kop-sil
                       (strcat "\U+2022 " (itoa kopya) " kopya nesne silindi\n\U+2022 " (itoa sifir) " s\U+0131f\U+0131r uzunluklu / bo\U+015F nesne silindi\n")
                       "")
                     (cond
                       (z-sil (strcat "\U+2022 " (itoa duz) " nesnenin y\U+00FCksekli\U+011Fi s\U+0131f\U+0131rland\U+0131\n"))
                       ((> zli 0) (strcat "\U+2022 " (itoa zli) " nesnenin y\U+00FCksekli\U+011Fi s\U+0131f\U+0131r de\U+011Fil (dokunulmad\U+0131). \U+00C7izgiler birle\U+015Fmiyorsa nedeni bu olabilir.\n"))
                       (T ""))
                     (if purge-sil "\U+2022 Kullan\U+0131lmayan katman, blok ve stiller silindi\n" "")
                     "\nBe\U+011Fenmezsen U yaz\U+0131p Enter'a bas: tek seferde geri al\U+0131n\U+0131r."))))
  (princ))

;;; ============================================================ 2) KATMANLARI KUR
(setq ea:katmanlar
  '(("AKS" 1 9) ("DUVAR" 7 50) ("KOLON" 7 50) ("KAPI" 3 18) ("PENCERE" 4 18) ("MERDIVEN" 6 18)
    ("MOBILYA" 8 9) ("TARAMA" 9 5) ("OLCU" 2 13) ("YAZI" 7 18) ("GORUNUS" 7 25) ("PAFTA" 7 35)
    ("LAZER-KESIM" 1 0) ("LAZER-KAZIMA" 5 0)))

(defun c:EAKATMAN (/ yeni var)
  (princ "\nEbru At\U+00F6lye \U+00B7 Katmanlar\U+0131 kur")
  (setq yeni 0 var 0)
  (foreach k ea:katmanlar
    (if (tblsearch "LAYER" (car k))
      (setq var (1+ var))
      (progn (ea:katman (car k) (cadr k) (caddr k)) (setq yeni (1+ yeni)))))
  (alert (strcat (itoa yeni) " katman eklendi"
                 (if (> var 0) (strcat ", " (itoa var) " katman zaten vard\U+0131 (dokunulmad\U+0131)") "")
                 ".\n\nAKS, DUVAR, KOLON, KAPI, PENCERE, MERDIVEN, MOBILYA, TARAMA, OLCU, YAZI, GORUNUS, PAFTA, LAZER-KESIM, LAZER-KAZIMA\n\n"
                 "\U+00C7izgi kal\U+0131nl\U+0131klar\U+0131 katmana ba\U+011Fl\U+0131: duvar 0,50 \U+00B7 g\U+00F6r\U+00FCn\U+00FC\U+015F 0,25 \U+00B7 kap\U+0131/pencere 0,18 \U+00B7 mobilya 0,09 mm.\n"
                 "Ekranda g\U+00F6rmek i\U+00E7in alttaki LWT (Lineweight) d\U+00FC\U+011Fmesini a\U+00E7."))
  (princ))

;;; ============================================================ 3) \U+00C7\U+0130ZG\U+0130LERDEN DUVAR
;; Se\U+00E7imdeki \U+00E7izgi ve \U+00E7oklu \U+00E7izgileri (p q) par\U+00E7alar\U+0131na ay\U+0131r\U+0131r
(defun ea:duvar-parcalar (ss / i e ed tip pts k sonuc)
  (setq i 0 sonuc nil ea:yay-sayisi 0)
  (while (< i (sslength ss))
    (setq e (ssname ss i) ed (entget e) tip (ea:dxf 0 ed) i (1+ i))
    (cond
      ((= tip "LINE")
       (setq sonuc (cons (list (ea:p2 (ea:dxf 10 ed)) (ea:p2 (ea:dxf 11 ed))) sonuc)))
      ((= tip "LWPOLYLINE")
       (setq pts nil)
       (foreach g ed
         (cond
           ((= (car g) 10) (setq pts (cons (list (cadr g) (caddr g)) pts)))
           ((and (= (car g) 42) (not (equal (cdr g) 0.0 1.0e-9)))
            (setq ea:yay-sayisi (1+ ea:yay-sayisi)))))
       (setq pts (reverse pts))
       (if (= (logand (ea:dxf 70 ed) 1) 1) (setq pts (append pts (list (car pts)))))
       (setq k 0)
       (while (< k (1- (length pts)))
         (setq sonuc (cons (list (nth k pts) (nth (1+ k) pts)) sonuc) k (1+ k))))))
  sonuc)

;; x, a-b par\U+00E7as\U+0131n\U+0131n i\U+00E7 k\U+0131sm\U+0131nda m\U+0131 (u\U+00E7lar hari\U+00E7)
(defun ea:ustunde (x a b eps / uz boy dik)
  (setq uz (distance a b))
  (if (> uz eps)
    (progn
      (setq boy (/ (ea:nokta (ea:eks x a) (ea:eks b a)) uz)
            dik (abs (/ (ea:capraz (ea:eks b a) (ea:eks x a)) uz)))
      (and (> boy eps) (< boy (- uz eps)) (< dik eps)))))

;; Par\U+00E7alar\U+0131 T birle\U+015Fimlerinde ve kesi\U+015Fimlerde b\U+00F6ler
(defun ea:duvar-bol (parcalar eps / sonuc a b nok x sirali son)
  (foreach s parcalar
    (setq a (car s) b (cadr s) nok (list a b))
    (if (> (distance a b) eps)
      (progn
        (foreach o parcalar
          (foreach x o
            (if (ea:ustunde x a b eps) (setq nok (cons x nok))))
          (setq x (inters a b (car o) (cadr o) T))
          (if (and x (ea:ustunde x a b eps)) (setq nok (cons x nok))))
        (setq sirali (vl-sort (mapcar '(lambda (p) (cons (distance a p) p)) nok)
                              '(lambda (u v) (< (car u) (car v))))
              son nil)
        (foreach x sirali
          (if (or (null son) (> (distance son (cdr x)) eps))
            (progn
              (if son (setq sonuc (cons (list son (cdr x)) sonuc)))
              (setq son (cdr x))))))))
  sonuc)

;; D\U+00FC\U+011F\U+00FCm listesinde (ea:dg) noktay\U+0131 bulur, yoksa ekler; s\U+0131ras\U+0131n\U+0131 d\U+00F6ner
(defun ea:dugum (p eps / i bul)
  (setq i 0)
  (while (and (null bul) (< i (length ea:dg)))
    (if (< (distance p (nth i ea:dg)) eps) (setq bul i))
    (setq i (1+ i)))
  (if (null bul)
    (setq ea:dg (append ea:dg (list p)) bul (1- (length ea:dg))))
  bul)

;; D\U+00FC\U+011F\U+00FCm p'de, saat y\U+00F6n\U+00FCn\U+00FCn tersine art arda gelen iki yar\U+0131 kenar\U+0131n (h1 sonra h2) aras\U+0131ndaki k\U+00F6\U+015Fe:
;; h1'in sol y\U+00FCz\U+00FC ile h2'nin sa\U+011F y\U+00FCz\U+00FCn\U+00FCn kesi\U+015Fimi. Yar\U+0131 kenar: (a\U+00E7\U+0131 kenar-no sol-kal\U+0131nl\U+0131k sa\U+011F-kal\U+0131nl\U+0131k)
(defun ea:kose (p h1 h2 kal / a1 a2 b1 b2 x)
  (setq a1 (car h1) a2 (car h2)
        b1 (ea:art p (ea:carp (ea:sol a1) (nth 2 h1)))
        b2 (ea:eks p (ea:carp (ea:sol a2) (nth 3 h2))))
  (if (< (abs (sin (- a2 a1))) 0.02)
    (setq x (ea:carp (ea:art b1 b2) 0.5))
    (progn
      (setq x (inters b1 (ea:art b1 (ea:yon a1)) b2 (ea:art b2 (ea:yon a2)) nil))
      (if (null x) (setq x (ea:carp (ea:art b1 b2) 0.5)))
      (if (> (distance x p) (* 4.0 kal))
        (setq x (ea:art p (ea:carp (ea:eks x p) (/ (* 4.0 kal) (distance x p))))))))
  x)

(defun ea:duvar-yuz (p q katman yuk eps)
  (if (> (distance p q) eps)
    (progn (ea:cizgi p q katman yuk) (setq ea:yuz-sayisi (1+ ea:yuz-sayisi)))))

;; Her d\U+00FC\U+011F\U+00FCmden \U+00E7\U+0131kan yar\U+0131 kenarlar, a\U+00E7\U+0131ya g\U+00F6re (saat y\U+00F6n\U+00FCn\U+00FCn tersine) s\U+0131ral\U+0131: ((a\U+00E7\U+0131 kenar-no kar\U+015F\U+0131-d\U+00FC\U+011F\U+00FCm) ...)
(defun ea:duvar-yildiz (kenarlar / n j p yarilar sonuc)
  (setq n 0)
  (while (< n (length ea:dg))
    (setq p (nth n ea:dg) yarilar nil j 0)
    (foreach k kenarlar
      (cond
        ((= (car k) n)
         (setq yarilar (cons (list (angle p (nth (cadr k) ea:dg)) j (cadr k)) yarilar)))
        ((= (cadr k) n)
         (setq yarilar (cons (list (angle p (nth (car k) ea:dg)) j (car k)) yarilar))))
      (setq j (1+ j)))
    (setq sonuc (cons (vl-sort yarilar '(lambda (u v) (< (car u) (car v)))) sonuc)
          n (1+ n)))
  (reverse sonuc))

;; Solunda a\U+00E7\U+0131k alan (yap\U+0131n\U+0131n d\U+0131\U+015F\U+0131) olan y\U+00F6nl\U+00FC kenarlar: ((kenar-no ba\U+015F-d\U+00FC\U+011F\U+00FCm) ...).
;; Her y\U+00F6nl\U+00FC kenar\U+0131n solundaki b\U+00F6lge dola\U+015F\U+0131l\U+0131r; alan\U+0131 art\U+0131 \U+00E7\U+0131kmayan b\U+00F6lge d\U+0131\U+015Far\U+0131s\U+0131d\U+0131r.
(defun ea:duvar-dis (kenarlar yildiz eps / j gezilen dis yol alan e u v yr m i bul sayac)
  (setq j 0)
  (foreach k kenarlar
    (foreach bas (list (car k) (cadr k))
      (if (not (member (list j bas) gezilen))
        (progn
          (setq yol nil alan 0.0 e j u bas sayac 0)
          (while (and (not (member (list e u) yol)) (< sayac 100000))
            (setq yol (cons (list e u) yol)
                  v (if (= (car (nth e kenarlar)) u) (cadr (nth e kenarlar)) (car (nth e kenarlar)))
                  alan (+ alan (/ (ea:capraz (nth u ea:dg) (nth v ea:dg)) 2.0))
                  yr (nth v yildiz) m (length yr) i 0 bul nil)
            ;; v d\U+00FC\U+011F\U+00FCm\U+00FCnde geldi\U+011Fimiz kenar\U+0131 bul, saat y\U+00F6n\U+00FCndeki kom\U+015Fusuyla devam et
            (while (and (null bul) (< i m))
              (if (= (cadr (nth i yr)) e) (setq bul i))
              (setq i (1+ i)))
            (setq e (cadr (nth (rem (+ bul m -1) m) yr)) u v sayac (1+ sayac)))
          (setq gezilen (append yol gezilen))
          (if (<= alan (* eps eps)) (setq dis (append yol dis))))))
    (setq j (1+ j)))
  dis)

;; parcalar: ((p q) ...), kal: kal\U+0131nl\U+0131k, konum: "Ortada" / "Ic" / "Dis". D\U+00F6ner: (kenar-say\U+0131s\U+0131 d\U+00FC\U+011F\U+00FCm-say\U+0131s\U+0131)
(defun ea:duvar-ciz (parcalar kal konum yuk katman / eps kenarlar ia ib mrk yildiz disari n j i m p yr k h h2 h0 sol sag koseler ka kb)
  (setq eps (max (* kal 0.02) 1.0e-6)
        parcalar (ea:duvar-bol parcalar eps)
        ea:dg nil kenarlar nil ea:yuz-sayisi 0)
  (foreach s parcalar
    (setq ia (ea:dugum (car s) eps) ib (ea:dugum (cadr s) eps))
    (if (and (/= ia ib)
             (not (member (list ia ib) kenarlar))
             (not (member (list ib ia) kenarlar)))
      (setq kenarlar (cons (list ia ib) kenarlar))))
  (if kenarlar
    (progn
      (setq yildiz (ea:duvar-yildiz kenarlar)
            disari (if (= konum "Ortada") nil (ea:duvar-dis kenarlar yildiz eps))
            mrk (list 0.0 0.0))
      (foreach q ea:dg (setq mrk (ea:art mrk q)))
      (setq mrk (ea:carp mrk (/ 1.0 (length ea:dg))) j 0)
      ;; her kenara sol ve sa\U+011F kal\U+0131nl\U+0131k ver: (ia ib sol sag)
      (setq kenarlar
        (mapcar
          '(lambda (k / a b sol-dis sag-dis sonuc)
             (setq a (nth (car k) ea:dg) b (nth (cadr k) ea:dg)
                   sol-dis (member (list j (car k)) disari)
                   sag-dis (member (list j (cadr k)) disari))
             (cond
               ;; aks \U+00E7izgisi ortada; iki yan\U+0131 da kapal\U+0131 olan ara b\U+00F6lme duvarlar\U+0131 da ortalan\U+0131r
               ((or (= konum "Ortada") (and (null sol-dis) (null sag-dis)))
                (setq sonuc (list (car k) (cadr k) (/ kal 2.0) (/ kal 2.0))))
               (T
                ;; iki yan\U+0131 da a\U+00E7\U+0131ksa (tek ba\U+015F\U+0131na duran duvar): se\U+00E7imin ortas\U+0131na bakan yan "i\U+00E7" say\U+0131l\U+0131r
                (if (and sol-dis sag-dis)
                  (if (> (ea:capraz (ea:eks b a) (ea:eks mrk a)) 0)
                    (setq sol-dis nil)
                    (setq sag-dis nil)))
                ;; Ic: \U+00E7izgi i\U+00E7 y\U+00FCzde, duvar d\U+0131\U+015Fa do\U+011Fru. Dis: \U+00E7izgi d\U+0131\U+015F y\U+00FCzde, duvar i\U+00E7e do\U+011Fru.
                (if (or (and sol-dis (= konum "Ic")) (and sag-dis (= konum "Dis")))
                  (setq sonuc (list (car k) (cadr k) kal 0.0))
                  (setq sonuc (list (car k) (cadr k) 0.0 kal)))))
             (setq j (1+ j))
             sonuc)
          kenarlar))
      ;; her d\U+00FC\U+011F\U+00FCmde k\U+00F6\U+015Fe noktalar\U+0131. Yar\U+0131 kenar: (a\U+00E7\U+0131 kenar-no sol-kal\U+0131nl\U+0131k sa\U+011F-kal\U+0131nl\U+0131k)
      (setq koseler nil n 0)
      (while (< n (length ea:dg))
        (setq p (nth n ea:dg)
              yr (mapcar
                   '(lambda (y / kk)
                      (setq kk (nth (cadr y) kenarlar))
                      (if (= (car kk) n)
                        (list (car y) (cadr y) (nth 2 kk) (nth 3 kk))
                        (list (car y) (cadr y) (nth 3 kk) (nth 2 kk))))
                   (nth n yildiz))
              m (length yr) i 0)
        (while (< i m)
          (setq h (nth i yr)
                h2 (nth (rem (1+ i) m) yr)
                h0 (nth (rem (+ i m -1) m) yr))
          (if (= m 1)
            (setq sol (ea:art p (ea:carp (ea:sol (car h)) (nth 2 h)))
                  sag (ea:eks p (ea:carp (ea:sol (car h)) (nth 3 h))))
            (setq sol (ea:kose p h h2 kal)
                  sag (ea:kose p h0 h kal)))
          (setq koseler (cons (list (list n (cadr h)) sol sag m) koseler) i (1+ i)))
        (setq n (1+ n)))
      ;; y\U+00FCzleri \U+00E7iz: sol y\U+00FCz a'daki sol k\U+00F6\U+015Feden b'deki sa\U+011F k\U+00F6\U+015Feye, sa\U+011F y\U+00FCz tersine; serbest u\U+00E7lara kapak
      (setq j 0)
      (foreach k kenarlar
        (setq ka (cdr (assoc (list (car k) j) koseler))
              kb (cdr (assoc (list (cadr k) j) koseler)))
        (ea:duvar-yuz (car ka) (cadr kb) katman yuk eps)
        (ea:duvar-yuz (cadr ka) (car kb) katman yuk eps)
        (if (= (caddr ka) 1) (ea:duvar-yuz (car ka) (cadr ka) katman yuk eps))
        (if (= (caddr kb) 1) (ea:duvar-yuz (car kb) (cadr kb) katman yuk eps))
        (setq j (1+ j)))))
  (list (length kenarlar) (length ea:dg)))

(defun c:EADUVAR (/ ss kal yuk konum sil parcalar sonuc i)
  (princ "\nEbru At\U+00F6lye \U+00B7 \U+00C7izgilerden duvar \U+00E7iz")
  (ea:birim-sor)
  (prompt "\nDuvar \U+00E7izgilerini se\U+00E7 (\U+00E7izgi ya da \U+00E7oklu \U+00E7izgi), sonra Enter: ")
  (setq ss (ssget '((0 . "LINE,LWPOLYLINE"))))
  (if (null ss)
    (princ "\nHi\U+00E7bir \U+00E7izgi se\U+00E7ilmedi.")
    (progn
      (setq kal (ea:cm (ea:sor-sayi "Duvar kal\U+0131nl\U+0131\U+011F\U+0131 (cm)" "duvar-kal" 20.0 nil))
            konum (ea:sor-secenek "Se\U+00E7ti\U+011Fin \U+00E7izgi duvar\U+0131n neresinde? Ic = i\U+00E7 y\U+00FCz\U+00FCnde, Dis = d\U+0131\U+015F y\U+00FCz\U+00FCnde" "duvar-konum" "Ortada Ic Dis" "Ortada")
            yuk (ea:cm (ea:sor-sayi "Duvar y\U+00FCksekli\U+011Fi (cm). Yaln\U+0131zca plan \U+00E7izimi i\U+00E7in 0" "duvar-yuk" 0.0 T))
            sil (ea:evet "Se\U+00E7ti\U+011Fin \U+00E7izgiler sonra silinsin mi?" "duvar-sil" "Hayir")
            parcalar (ea:duvar-parcalar ss))
      (if (null parcalar)
        (alert "Se\U+00E7imde duvar olabilecek d\U+00FCz \U+00E7izgi yok.")
        (progn
          (ea:basla)
          (ea:katman "DUVAR" 7 50)
          (setq sonuc (ea:duvar-ciz parcalar kal konum yuk "DUVAR"))
          (if sil
            (progn
              (setq i 0)
              (while (< i (sslength ss)) (entdel (ssname ss i)) (setq i (1+ i)))))
          (ea:bitir)
          (princ (strcat "\n" (itoa (car sonuc)) " duvar par\U+00E7as\U+0131 \U+00E7izildi (DUVAR katman\U+0131, "
                         (itoa ea:yuz-sayisi) " \U+00E7izgi)."
                         (if (> ea:yay-sayisi 0)
                           (strcat " " (itoa ea:yay-sayisi) " yay par\U+00E7as\U+0131 d\U+00FCz \U+00E7izgi say\U+0131ld\U+0131.")
                           "")
                         " Be\U+011Fenmezsen U yaz."))))))
  (princ))

;;; ============================================================ 4) KAPI VE PENCERE
;; e \U+00E7izgisine paralel, bo\U+015Flu\U+011Fu kar\U+015F\U+0131layan en yak\U+0131n \U+00E7izgi: (ename i\U+015Faretli-uzakl\U+0131k) ya da nil
(defun ea:karsi-yuz (e a u p1 p2 / ss i o od c d1 lo v dd k1 k2 yakin uzak pay en-iyi)
  (setq yakin (ea:cm 3.0) uzak (ea:cm 100.0) pay (* (distance p1 p2) 1.0e-6) i 0
        ss (ssget "_X" (list '(0 . "LINE") (cons 410 (getvar "CTAB")))))
  (while (and ss (< i (sslength ss)))
    (setq o (ssname ss i) i (1+ i))
    (if (not (eq o e))
      (progn
        (setq od (entget o) c (ea:p2 (ea:dxf 10 od)) d1 (ea:p2 (ea:dxf 11 od)) lo (distance c d1))
        (if (> lo 1.0e-9)
          (progn
            (setq v (ea:carp (ea:eks d1 c) (/ 1.0 lo)))
            (if (< (abs (ea:capraz u v)) 0.01)
              (progn
                (setq dd (ea:capraz u (ea:eks c a))
                      k1 (ea:nokta (ea:eks p1 c) v)
                      k2 (ea:nokta (ea:eks p2 c) v))
                (if (and (> (abs dd) yakin) (< (abs dd) uzak)
                         (> (min k1 k2) (- pay)) (< (max k1 k2) (+ lo pay))
                         (or (null en-iyi) (< (abs dd) (abs (cadr en-iyi)))))
                  (setq en-iyi (list o dd))))))))))
  en-iyi)

;; e \U+00E7izgisinden x1-x2 aras\U+0131n\U+0131 \U+00E7\U+0131kar\U+0131r (iki par\U+00E7a kal\U+0131r)
(defun ea:cizgi-bol (e x1 x2 / ed a b gec yeni z1 z2)
  (setq ed (entget e) a (ea:p2 (ea:dxf 10 ed)) b (ea:p2 (ea:dxf 11 ed))
        z1 (caddr (ea:dxf 10 ed)) z2 (caddr (ea:dxf 11 ed)))
  (if (> (distance a x1) (distance a x2)) (setq gec x1 x1 x2 x2 gec))
  (setq yeni (vl-remove-if '(lambda (g) (member (car g) '(-1 5 330 102 360))) ed))
  (if (> (distance x2 b) 1.0e-7)
    (entmake (subst (list 10 (car x2) (cadr x2) z1) (assoc 10 yeni) yeni)))
  (if (> (distance a x1) 1.0e-7)
    (entmod (subst (list 11 (car x1) (cadr x1) z2) (assoc 11 ed) ed))
    (entdel e)))

(defun ea:yay (merkez yaricap a1 a2 katman)
  (entmake (list '(0 . "ARC") (cons 8 katman) (cons 10 (ea:p3 merkez)) (cons 40 yaricap)
                 (cons 50 a1) (cons 51 a2))))

;; tur: "kapi" / "pencere". e: t\U+0131klanan \U+00E7izgi, pk: t\U+0131klanan nokta (WCS). A\U+00E7\U+0131ld\U+0131ysa T d\U+00F6ner.
(defun ea:bosluk-ac (tur gen e pk / ed a b uz u boy p1 p2 kr dd nrm q1 q2 kat yuk orta s ic uc h k son a1 a2)
  (setq ed (entget e))
  (cond
    ((/= (ea:dxf 0 ed) "LINE")
     (princ "\nBu d\U+00FCz bir \U+00E7izgi de\U+011Fil. Duvar\U+0131n \U+00E7oklu \U+00E7izgiyse (polyline) \U+00F6nce X (EXPLODE) ile patlat, sonra yeniden dene.")
     nil)
    (T
     (setq a (ea:p2 (ea:dxf 10 ed)) b (ea:p2 (ea:dxf 11 ed)) uz (distance a b)
           kat (ea:dxf 8 ed) yuk (ea:dxf 39 ed))
     (if (< uz 1.0e-9)
       nil
       (progn
         (setq u (ea:carp (ea:eks b a) (/ 1.0 uz))
               boy (ea:nokta (ea:eks (ea:p2 pk) a) u))
         (if (or (< (- boy (/ gen 2.0)) 0.0) (> (+ boy (/ gen 2.0)) uz))
           (progn
             (princ "\nBo\U+015Fluk bu \U+00E7izgiye s\U+0131\U+011Fm\U+0131yor: duvar\U+0131n ucuna \U+00E7ok yak\U+0131n t\U+0131klad\U+0131n ya da geni\U+015Flik fazla.")
             nil)
           (progn
             (setq p1 (ea:art a (ea:carp u (- boy (/ gen 2.0))))
                   p2 (ea:art a (ea:carp u (+ boy (/ gen 2.0))))
                   kr (ea:karsi-yuz e a u p1 p2))
             (if (null kr)
               (progn
                 (princ "\nDuvar\U+0131n kar\U+015F\U+0131 y\U+00FCz\U+00FC bulunamad\U+0131. Duvar, birbirine paralel iki d\U+00FCz \U+00E7izgi olmal\U+0131 (aras\U+0131 3-100 cm).")
                 nil)
               (progn
                 (setq dd (cadr kr)
                       nrm (ea:carp (list (- (cadr u)) (car u)) (if (> dd 0) 1.0 -1.0))
                       q1 (ea:art p1 (ea:carp nrm (abs dd)))
                       q2 (ea:art p2 (ea:carp nrm (abs dd))))
                 (ea:cizgi-bol e p1 p2)
                 (ea:cizgi-bol (car kr) q1 q2)
                 (ea:cizgi p1 q1 kat yuk)
                 (ea:cizgi p2 q2 kat yuk)
                 (if (= tur "pencere")
                   (progn
                     (ea:katman "PENCERE" 4 18)
                     (ea:cizgi p1 p2 "PENCERE" nil)
                     (ea:cizgi q1 q2 "PENCERE" nil)
                     (ea:cizgi (ea:carp (ea:art p1 q1) 0.5) (ea:carp (ea:art p2 q2) 0.5) "PENCERE" nil))
                   (progn
                     (setq orta (ea:carp (ea:art (ea:art p1 p2) (ea:art q1 q2)) 0.25)
                           s (getpoint (trans (ea:p3 orta) 0 1)
                                       "\nKap\U+0131 nereye a\U+00E7\U+0131ls\U+0131n? A\U+00E7\U+0131laca\U+011F\U+0131 tarafta, mente\U+015Fenin olaca\U+011F\U+0131 k\U+00F6\U+015Feye yak\U+0131n bir yere t\U+0131kla (sembol istemiyorsan Enter): "))
                     (if s
                       (progn
                         (setq s (ea:eks (ea:p2 (trans s 1 0)) orta)
                               ic (>= (ea:nokta s nrm) 0)      ; kar\U+015F\U+0131 y\U+00FCz taraf\U+0131na m\U+0131 a\U+00E7\U+0131l\U+0131yor
                               uc (< (ea:nokta s u) 0))         ; mente\U+015Fe 1. u\U+00E7ta m\U+0131
                         (setq h (if ic (if uc q1 q2) (if uc p1 p2))
                               k (if ic (if uc q2 q1) (if uc p2 p1))
                               son (ea:art h (ea:carp nrm (if ic gen (- gen))))
                               a1 (angle h son) a2 (angle h k))
                         (ea:katman "KAPI" 3 18)
                         (ea:cizgi h son "KAPI" nil)
                         (if (< (abs (- (rem (+ (- a2 a1) (* 4.0 pi)) (* 2.0 pi)) (/ pi 2.0))) 0.01)
                           (ea:yay h gen a1 a2 "KAPI")
                           (ea:yay h gen a2 a1 "KAPI"))))))
                 T)))))))))

(defun ea:bosluk-komutu (tur / gen sec devam sayi)
  (ea:birim-sor)
  (setq gen (ea:cm (ea:sor-sayi (if (= tur "kapi") "Kap\U+0131 geni\U+015Fli\U+011Fi (cm)" "Pencere geni\U+015Fli\U+011Fi (cm)")
                                (strcat tur "-gen") (if (= tur "kapi") 90.0 120.0) nil))
        devam T sayi 0)
  (ea:basla)
  (while devam
    (setvar "ERRNO" 0)
    (setq sec (entsel (strcat "\n" (if (= tur "kapi") "Kap\U+0131n\U+0131n" "Pencerenin")
                              " ortas\U+0131 i\U+00E7in duvar\U+0131n bir y\U+00FCz \U+00E7izgisine t\U+0131kla (bitirmek i\U+00E7in Enter): ")))
    (cond
      ((= (getvar "ERRNO") 7) (princ "\nBo\U+015Flu\U+011Fa t\U+0131klad\U+0131n; duvar \U+00E7izgisinin tam \U+00FCst\U+00FCne t\U+0131kla."))
      ((null sec) (setq devam nil))
      (T
       (if (ea:bosluk-ac tur gen (car sec) (trans (cadr sec) 1 0))
         (progn
           (setq sayi (1+ sayi))
           ;; her bo\U+015Fluk ayr\U+0131 bir geri alma ad\U+0131m\U+0131 olsun
           (ea:geri-kapat)
           (ea:geri-ac))))))
  (ea:bitir)
  (princ (strcat "\n" (itoa sayi) (if (= tur "kapi") " kap\U+0131" " pencere") " a\U+00E7\U+0131ld\U+0131."))
  (princ))

(defun c:EAKAPI () (princ "\nEbru At\U+00F6lye \U+00B7 Kap\U+0131 a\U+00E7") (ea:bosluk-komutu "kapi"))
(defun c:EAPENCERE () (princ "\nEbru At\U+00F6lye \U+00B7 Pencere a\U+00E7") (ea:bosluk-komutu "pencere"))

;;; ============================================================ 5) ALAN YAZ
(defun ea:dilim (kiris b / aci yc)
  (setq aci (* 4.0 (atan b))
        yc (/ kiris (* 2.0 (sin (/ aci 2.0)))))
  (* 0.5 yc yc (- aci (sin aci))))

;; Kapal\U+0131 \U+00E7oklu \U+00E7izginin (alan orta-nokta) de\U+011Ferleri, \U+00E7izim biriminde
(defun ea:alan-hesap (ed / pts blg n i a p q b cx cy)
  (foreach g ed
    (cond
      ((= (car g) 10) (setq pts (cons (list (cadr g) (caddr g)) pts) blg (cons 0.0 blg)))
      ((= (car g) 42) (setq blg (cons (cdr g) (cdr blg))))))
  (setq pts (reverse pts) blg (reverse blg) n (length pts) i 0 a 0.0 cx 0.0 cy 0.0)
  (while (< i n)
    (setq p (nth i pts) q (nth (rem (1+ i) n) pts) b (nth i blg)
          a (+ a (/ (ea:capraz p q) 2.0)))
    (if (not (equal b 0.0 1.0e-9))
      (setq a (+ a (ea:dilim (distance p q) b))))
    (setq cx (+ cx (car p)) cy (+ cy (cadr p)) i (1+ i)))
  (list (abs a) (list (/ cx n) (/ cy n))))

(defun c:EAALAN (/ ss i h metre sonuc m2 toplam)
  (princ "\nEbru At\U+00F6lye \U+00B7 Alan yaz")
  (ea:birim-sor)
  (prompt "\nAlan\U+0131 yaz\U+0131lacak kapal\U+0131 \U+00E7oklu \U+00E7izgileri se\U+00E7 (odan\U+0131n i\U+00E7ine BO komutuyla t\U+0131klayarak olu\U+015Fturabilirsin): ")
  (setq ss (ssget '((0 . "LWPOLYLINE") (-4 . "&") (70 . 1))))
  (if (null ss)
    (princ "\nKapal\U+0131 \U+00E7oklu \U+00E7izgi se\U+00E7ilmedi.")
    (progn
      (setq h (ea:cm (ea:sor-sayi "Yaz\U+0131 y\U+00FCksekli\U+011Fi (cm). 1/100 i\U+00E7in 20-25, 1/50 i\U+00E7in 10-12" "alan-yazi" 20.0 nil))
            metre (ea:cm 100.0) i 0 toplam 0.0)
      (ea:basla)
      (ea:katman "YAZI" 7 18)
      (while (< i (sslength ss))
        (setq sonuc (ea:alan-hesap (entget (ssname ss i)))
              m2 (/ (car sonuc) (* metre metre))
              toplam (+ toplam m2) i (1+ i))
        (ea:yazi (cadr sonuc) h (strcat (ea:degistir (rtos m2 2 2) "." ",") " m\U+00B2") "YAZI" 1))
      (ea:bitir)
      (princ (strcat "\n" (itoa (sslength ss)) " alan yaz\U+0131ld\U+0131. Toplam: "
                     (ea:degistir (rtos toplam 2 2) "." ",") " m\U+00B2"))))
  (princ))

;;; ============================================================ 6) PAFTA KUR
;; (geni\U+015Flik y\U+00FCkseklik) mm
(defun ea:kagit (ad yatay / k)
  (setq k (cdr (assoc ad '(("A0" 841 1189) ("A1" 594 841) ("A2" 420 594) ("A3" 297 420) ("A4" 210 297)))))
  (if yatay (list (cadr k) (car k)) k))

(defun ea:bugun (/ s)
  (setq s (itoa (fix (getvar "CDATE"))))
  (strcat (substr s 7 2) "." (substr s 5 2) "." (substr s 1 4)))

(defun ea:dortgen (p0 w h katman ek)
  (ea:cokcizgi (list p0 (ea:art p0 (list w 0.0)) (ea:art p0 (list w h)) (ea:art p0 (list 0.0 h))) T katman ek))

(defun c:EAPAFTA (/ ad yon olcek proje ogrenci ders p0 k kg w h kw kh kx ky)
  (princ "\nEbru At\U+00F6lye \U+00B7 Pafta kur")
  (ea:birim-sor)
  (setq ad (ea:sor-secenek "K\U+00E2\U+011F\U+0131t" "pafta-kagit" "A0 A1 A2 A3 A4" "A1")
        yon (ea:sor-secenek "Y\U+00F6n" "pafta-yon" "Yatay Dikey" "Yatay")
        olcek (ea:sor-sayi "\U+00D6l\U+00E7ek 1 /" "pafta-olcek" 100.0 nil)
        proje (ea:sor-metin "Proje ad\U+0131" "pafta-proje" "")
        ogrenci (ea:sor-metin "Ad\U+0131n soyad\U+0131n" "pafta-ogrenci" "")
        ders (ea:sor-metin "Ders / st\U+00FCdyo" "pafta-ders" "")
        p0 (getpoint "\nPaftan\U+0131n sol alt k\U+00F6\U+015Fesi nereye gelsin? Bir nokta g\U+00F6ster: "))
  (if p0
    (progn
      (setq p0 (ea:p2 (trans p0 1 0))
            k (ea:cm (/ olcek 10.0))               ; k\U+00E2\U+011F\U+0131t \U+00FCst\U+00FCndeki 1 mm = k \U+00E7izim birimi
            kg (ea:kagit ad (= yon "Yatay"))
            w (* k (car kg)) h (* k (cadr kg))
            kw (* k (min 180.0 (- (car kg) 20.0))) kh (* k 32.0)
            kx (- (+ (car p0) w) (* k 10.0) kw) ky (+ (cadr p0) (* k 10.0)))
      (ea:basla)
      (ea:katman "PAFTA" 7 35)
      (ea:katman "PAFTA-KAGIT" 8 0)
      (regapp "EBRUATOLYE")
      ;; k\U+00E2\U+011F\U+0131t kenar\U+0131: EAPDF bu \U+00E7er\U+00E7eveyi tan\U+0131r
      (ea:dortgen p0 w h "PAFTA-KAGIT"
                  (list (list -3 (list "EBRUATOLYE" (cons 1000 ad) (cons 1000 yon) (cons 1040 olcek)))))
      ;; i\U+00E7 \U+00E7er\U+00E7eve (10 mm pay)
      (ea:dortgen (ea:art p0 (list (* k 10.0) (* k 10.0))) (- w (* k 20.0)) (- h (* k 20.0)) "PAFTA" nil)
      ;; k\U+00FCnye: sa\U+011F altta 3 sat\U+0131r
      (ea:dortgen (list kx ky) kw kh "PAFTA" nil)
      (ea:cizgi (list kx (+ ky (* k 9.0))) (list (+ kx kw) (+ ky (* k 9.0))) "PAFTA" nil)
      (ea:cizgi (list kx (+ ky (* k 18.0))) (list (+ kx kw) (+ ky (* k 18.0))) "PAFTA" nil)
      (ea:cizgi (list (+ kx (/ kw 2.0)) ky) (list (+ kx (/ kw 2.0)) (+ ky (* k 18.0))) "PAFTA" nil)
      (ea:yazi (list (+ kx (* k 3.0)) (+ ky (* k 22.0))) (* k 5.0) proje "PAFTA" 0)
      (ea:yazi (list (+ kx (* k 3.0)) (+ ky (* k 12.0))) (* k 3.0) ogrenci "PAFTA" 0)
      (ea:yazi (list (+ kx (/ kw 2.0) (* k 3.0)) (+ ky (* k 12.0))) (* k 3.0) ders "PAFTA" 0)
      (ea:yazi (list (+ kx (* k 3.0)) (+ ky (* k 3.0))) (* k 3.0) (strcat "\U+00D6L\U+00C7EK 1/" (ea:sayi-yaz olcek)) "PAFTA" 0)
      (ea:yazi (list (+ kx (/ kw 2.0) (* k 3.0)) (+ ky (* k 3.0))) (* k 3.0) (ea:bugun) "PAFTA" 0)
      (ea:bitir)
      (princ (strcat "\n" ad " " yon " pafta kuruldu (1/" (ea:sayi-yaz olcek) "). \U+00C7izimini \U+00E7er\U+00E7evenin i\U+00E7ine ta\U+015F\U+0131; "
                     "PDF almak i\U+00E7in EAPDF yaz\U+0131p \U+00E7er\U+00E7evenin d\U+0131\U+015F kenar\U+0131na t\U+0131kla."))))
  (princ))

;;; ============================================================ 7) PDF KAYDET
(defun ea:medya (ad yatay / kg)
  (setq kg (ea:kagit ad yatay))
  (strcat "ISO full bleed " ad " (" (itoa (car kg)) ".00 x " (itoa (cadr kg)) ".00 MM)"))

(defun ea:zaman (/ s)
  (setq s (strcat (rtos (getvar "CDATE") 2 6) "000000"))
  (strcat (substr s 1 8) "-" (substr s 10 6)))

(defun c:EAPDF (/ sec ed xd ad yon olcek p1 p2 xs ys renkli k ctb yol)
  (princ "\nEbru At\U+00F6lye \U+00B7 PDF kaydet")
  (ea:birim-sor)
  (if (/= (getvar "CTAB") "Model")
    (alert "Bu komut Model sekmesinde \U+00E7al\U+0131\U+015F\U+0131r. Alttaki Model sekmesine ge\U+00E7ip yeniden dene.")
    (progn
      (setvar "ERRNO" 0)
      (setq sec (entsel "\nPafta \U+00E7er\U+00E7evesinin d\U+0131\U+015F kenar\U+0131na t\U+0131kla (alan\U+0131 pencereyle g\U+00F6stermek i\U+00E7in Enter): "))
      (if sec
        (setq ed (entget (car sec) '("EBRUATOLYE"))
              xd (cdr (assoc "EBRUATOLYE" (cdr (assoc -3 ed))))))
      (cond
        (xd
         (setq ad (cdr (nth 0 xd)) yon (cdr (nth 1 xd)) olcek (cdr (nth 2 xd)) xs nil ys nil)
         (foreach g ed
           (if (= (car g) 10) (setq xs (cons (cadr g) xs) ys (cons (caddr g) ys))))
         (setq p1 (trans (list (apply 'min xs) (apply 'min ys) 0.0) 0 1)
               p2 (trans (list (apply 'max xs) (apply 'max ys) 0.0) 0 1)))
        (T
         (if sec (princ "\nBu, EAPAFTA ile kurulmu\U+015F bir pafta \U+00E7er\U+00E7evesi de\U+011Fil. Alan\U+0131 pencereyle g\U+00F6ster."))
         (setq p1 (getpoint "\nBas\U+0131lacak alan\U+0131n bir k\U+00F6\U+015Fesi: "))
         (if p1 (setq p2 (getcorner p1 "\nKar\U+015F\U+0131 k\U+00F6\U+015Fesi: ")))
         (if p2
           (setq ad (ea:sor-secenek "K\U+00E2\U+011F\U+0131t" "pafta-kagit" "A0 A1 A2 A3 A4" "A1")
                 yon (ea:sor-secenek "Y\U+00F6n" "pafta-yon" "Yatay Dikey" "Yatay")
                 olcek (ea:sor-sayi "\U+00D6l\U+00E7ek 1 /" "pafta-olcek" 100.0 nil)))))
      (if (and p1 p2)
        (progn
          (setq renkli (= (ea:sor-secenek "\U+00C7izgiler" "pdf-renk" "Siyah Renkli" "Siyah") "Renkli")
                k (ea:cm (/ olcek 10.0))
                ctb (if (= (getvar "PSTYLEMODE") 1)
                      (if renkli "acad.ctb" "monochrome.ctb")
                      (if renkli "acad.stb" "monochrome.stb"))
                yol (strcat (getvar "DWGPREFIX") (vl-filename-base (getvar "DWGNAME")) "-" ad "-" (ea:zaman) ".pdf"))
          (ea:basla)
          (setq ea:eski-arkaplan (getvar "BACKGROUNDPLOT"))
          (setvar "BACKGROUNDPLOT" 0)
          (setvar "OSMODE" 0)
          (command "_.-PLOT" "_Yes" "Model" "DWG To PDF.pc3" (ea:medya ad (= yon "Yatay")) "_Millimeters"
                   (if (= yon "Yatay") "_Landscape" "_Portrait") "_No" "_Window" p1 p2
                   (strcat "1=" (rtos k 2 6)) "_Center" "_Yes" ctb "_Yes" "_A" yol "_No" "_Yes")
          (if (> (getvar "CMDACTIVE") 0) (command))
          (ea:bitir)
          (if (findfile yol)
            (alert (strcat "PDF kaydedildi (" ad ", 1/" (ea:sayi-yaz olcek) "):\n\n" yol))
            (alert (strcat "PDF kaydedilemedi.\n\nElle almak i\U+00E7in: PLOT komutu > Printer: DWG To PDF.pc3 > Plot area: Window > "
                           "Scale: 1 mm = " (ea:sayi-yaz k) " units.")))))))
  (princ))

;;; ============================================================ 8) LAZER \U+0130\U+00C7\U+0130N DXF
(defun ea:dxf-yaz (f kod deger)
  (write-line (itoa kod) f)
  (write-line deger f))

(defun ea:dxf-sayi (x) (rtos x 2 6))

(defun ea:dxf-nokta (f p k)
  (ea:dxf-yaz f 10 (ea:dxf-sayi (* k (car p))))
  (ea:dxf-yaz f 20 (ea:dxf-sayi (* k (cadr p))))
  (ea:dxf-yaz f 30 "0.0"))

;; pts: ((x y [bombe]) ...)
(defun ea:dxf-cokcizgi (f katman pts kapali k)
  (ea:dxf-yaz f 0 "POLYLINE")
  (ea:dxf-yaz f 8 katman)
  (ea:dxf-yaz f 66 "1")
  (ea:dxf-nokta f '(0.0 0.0) k)
  (ea:dxf-yaz f 70 (if kapali "1" "0"))
  (foreach p pts
    (ea:dxf-yaz f 0 "VERTEX")
    (ea:dxf-yaz f 8 katman)
    (ea:dxf-nokta f p k)
    (if (and (caddr p) (not (equal (caddr p) 0.0 1.0e-9)))
      (ea:dxf-yaz f 42 (ea:dxf-sayi (caddr p)))))
  (ea:dxf-yaz f 0 "SEQEND")
  (ea:dxf-yaz f 8 katman))

;; E\U+011Friyi (spline) 80 par\U+00E7aya b\U+00F6ler. ActiveX yoksa hata verir; \U+00E7a\U+011F\U+0131ran yakalar.
(defun ea:egri-ham (e / p0 p1 i pts q)
  (vl-load-com)
  (setq p0 (vlax-curve-getStartParam e) p1 (vlax-curve-getEndParam e) i 0)
  (while (<= i 80)
    (setq q (vlax-curve-getPointAtParam e (+ p0 (* (- p1 p0) (/ i 80.0))))
          pts (cons (list (car q) (cadr q)) pts)
          i (1+ i)))
  (reverse pts))

;; Nesneyi dosyaya yazar. Yaz\U+0131ld\U+0131ysa T, atland\U+0131ysa nil.
(defun ea:dxf-nesne (f e k / ed tip kat pts b bayrak v m c oran a0 a1 n i a r)
  (setq ed (entget e) tip (ea:dxf 0 ed) kat (ea:dxf 8 ed))
  (cond
    ((= tip "LINE")
     (ea:dxf-yaz f 0 "LINE") (ea:dxf-yaz f 8 kat)
     (ea:dxf-nokta f (ea:dxf 10 ed) k)
     (ea:dxf-yaz f 11 (ea:dxf-sayi (* k (car (ea:dxf 11 ed)))))
     (ea:dxf-yaz f 21 (ea:dxf-sayi (* k (cadr (ea:dxf 11 ed)))))
     (ea:dxf-yaz f 31 "0.0")
     T)
    ((= tip "CIRCLE")
     (ea:dxf-yaz f 0 "CIRCLE") (ea:dxf-yaz f 8 kat)
     (ea:dxf-nokta f (ea:dxf 10 ed) k)
     (ea:dxf-yaz f 40 (ea:dxf-sayi (* k (ea:dxf 40 ed))))
     T)
    ((= tip "ARC")
     (ea:dxf-yaz f 0 "ARC") (ea:dxf-yaz f 8 kat)
     (ea:dxf-nokta f (ea:dxf 10 ed) k)
     (ea:dxf-yaz f 40 (ea:dxf-sayi (* k (ea:dxf 40 ed))))
     (ea:dxf-yaz f 50 (ea:dxf-sayi (/ (* (ea:dxf 50 ed) 180.0) pi)))
     (ea:dxf-yaz f 51 (ea:dxf-sayi (/ (* (ea:dxf 51 ed) 180.0) pi)))
     T)
    ((= tip "LWPOLYLINE")
     (foreach g ed
       (cond
         ((= (car g) 10) (setq pts (cons (list (cadr g) (caddr g) 0.0) pts)))
         ((= (car g) 42) (setq pts (cons (list (car (car pts)) (cadr (car pts)) (cdr g)) (cdr pts))))))
     (ea:dxf-cokcizgi f kat (reverse pts) (= (logand (ea:dxf 70 ed) 1) 1) k)
     T)
    ((= tip "POLYLINE")
     (setq bayrak (ea:dxf 70 ed))
     (if (/= (logand bayrak 80) 0)
       nil
       (progn
         (setq v (entnext e))
         (while (and v (= (ea:dxf 0 (entget v)) "VERTEX"))
           (setq b (ea:dxf 42 (entget v))
                 pts (cons (list (car (ea:dxf 10 (entget v))) (cadr (ea:dxf 10 (entget v))) (if b b 0.0)) pts)
                 v (entnext v)))
         (ea:dxf-cokcizgi f kat (reverse pts) (= (logand bayrak 1) 1) k)
         T)))
    ((= tip "ELLIPSE")
     (setq c (ea:p2 (ea:dxf 10 ed)) m (ea:p2 (ea:dxf 11 ed)) oran (ea:dxf 40 ed)
           a0 (ea:dxf 41 ed) a1 (ea:dxf 42 ed) n 72 i 0)
     (if (< a1 a0) (setq a1 (+ a1 (* 2.0 pi))))
     (setq r (list (* (- (cadr m)) oran) (* (car m) oran)))
     (while (<= i n)
       (setq a (+ a0 (* (- a1 a0) (/ i 72.0)))
             pts (cons (ea:art c (ea:art (ea:carp m (cos a)) (ea:carp r (sin a)))) pts)
             i (1+ i)))
     (if (> (- a1 a0) (- (* 2.0 pi) 1.0e-6))
       (ea:dxf-cokcizgi f kat (cdr pts) T k)
       (ea:dxf-cokcizgi f kat (reverse pts) nil k))
     T)
    ((= tip "SPLINE")
     (setq pts (vl-catch-all-apply 'ea:egri-ham (list e)))
     (if (or (vl-catch-all-error-p pts) (null pts))
       nil
       (progn
         (if (= (logand (ea:dxf 70 ed) 1) 1)
           (ea:dxf-cokcizgi f kat (cdr pts) T k)
           (ea:dxf-cokcizgi f kat pts nil k))
         T)))
    (T nil)))

(defun ea:tarayici (adres)
  (startapp "explorer" adres))

(defun c:EALAZER (/ ss yol f i n e tip yazilan atlanan a k)
  (princ "\nEbru At\U+00F6lye \U+00B7 Lazer i\U+00E7in DXF kaydet")
  (ea:birim-sor)
  (prompt "\nLazerde kesilecek / kaz\U+0131nacak \U+00E7izgileri se\U+00E7, sonra Enter: ")
  (setq ss (ssget))
  (if (null ss)
    (princ "\nHi\U+00E7bir \U+015Fey se\U+00E7ilmedi.")
    (progn
      (setq yol (getfiled "Lazer DXF dosyas\U+0131n\U+0131 kaydet"
                          (strcat (getvar "DWGPREFIX") (vl-filename-base (getvar "DWGNAME")) "-lazer")
                          "dxf" 1))
      (if yol (setq f (open yol "w")))
      (cond
        ((null yol) (princ "\nVazge\U+00E7ildi."))
        ((null f) (alert "Dosya yaz\U+0131lamad\U+0131. Ba\U+015Fka bir klas\U+00F6r dene (\U+00F6r. Masa\U+00FCst\U+00FC)."))
        (T
         (setq k (ea:mm-carpan) i 0 n (sslength ss) yazilan 0 atlanan nil)
         (ea:dxf-yaz f 0 "SECTION") (ea:dxf-yaz f 2 "HEADER")
         (ea:dxf-yaz f 9 "$ACADVER") (ea:dxf-yaz f 1 "AC1009")
         (ea:dxf-yaz f 9 "$INSUNITS") (ea:dxf-yaz f 70 "4")
         (ea:dxf-yaz f 0 "ENDSEC")
         (ea:dxf-yaz f 0 "SECTION") (ea:dxf-yaz f 2 "ENTITIES")
         (while (< i n)
           (setq e (ssname ss i) tip (ea:dxf 0 (entget e)) i (1+ i))
           (if (ea:dxf-nesne f e k)
             (setq yazilan (1+ yazilan))
             (if (setq a (assoc tip atlanan))
               (setq atlanan (subst (cons tip (1+ (cdr a))) a atlanan))
               (setq atlanan (cons (cons tip 1) atlanan)))))
         (ea:dxf-yaz f 0 "ENDSEC") (ea:dxf-yaz f 0 "EOF")
         (close f)
         (alert (strcat (itoa yazilan) " nesne yaz\U+0131ld\U+0131 (\U+00F6l\U+00E7\U+00FCler mm):\n" yol
                        (if atlanan
                          (strcat "\n\nAtlananlar: "
                                  (apply 'strcat (mapcar '(lambda (x) (strcat (itoa (cdr x)) " " (car x) "  ")) atlanan))
                                  "\nBloklar\U+0131 (INSERT) \U+00F6nce X (EXPLODE) ile patlat. Tarama ve yaz\U+0131lar lazere gitmez.")
                          "")
                        "\n\n\U+015Eimdi bu dosyay\U+0131 At\U+00F6lye'deki Lazer Kesim Haz\U+0131rlay\U+0131c\U+0131'ya b\U+0131rak: maket \U+00F6l\U+00E7e\U+011Fini se\U+00E7, par\U+00E7alar plakaya dizilsin."))
         (if (ea:evet "Lazer Kesim Haz\U+0131rlay\U+0131c\U+0131 taray\U+0131c\U+0131da a\U+00E7\U+0131ls\U+0131n m\U+0131?" "lazer-ac" "Evet")
           (ea:tarayici (strcat ea:site "#/lazer")))))))
  (princ))

;;; ============================================================ g\U+00FCncelleme
(defun ea:surum-sayi (s / n i c parca)
  (setq n 0 parca "" s (strcat s ".") i 1)
  (while (<= i (strlen s))
    (setq c (substr s i 1))
    (if (= c ".")
      (setq n (+ (* n 100) (atoi parca)) parca "")
      (setq parca (strcat parca c)))
    (setq i (1+ i)))
  n)

(defun ea:json-deger (metin anahtar / i j)
  (setq i (vl-string-search (strcat "\"" anahtar "\":\"") metin))
  (if i
    (progn
      (setq i (+ i (strlen anahtar) 4)
            j (vl-string-search "\"" metin i))
      (if j (substr metin (1+ i) (- j i))))))

(defun ea:indir-ham (adres / o r)
  (vl-load-com)
  (setq o (vlax-create-object "WinHttp.WinHttpRequest.5.1"))
  (vlax-invoke-method o 'SetTimeouts 3000 3000 3000 6000)
  (vlax-invoke-method o 'Open "GET" adres :vlax-false)
  (vlax-invoke-method o 'Send)
  (if (= (vlax-get-property o 'Status) 200)
    (setq r (vlax-get-property o 'ResponseText)))
  (vlax-release-object o)
  r)

;; Adresteki metni indirir; olmazsa nil (internet yok, ActiveX yok...)
(defun ea:indir (adres / r)
  (setq r (vl-catch-all-apply 'ea:indir-ham (list adres)))
  (if (or (vl-catch-all-error-p r) (/= (type r) 'STR)) nil r))

(defun ea:onbellek-klasoru (/ d)
  (setq d (getenv "APPDATA"))
  (if d (strcat d "\\EbruAtolye")))

(defun ea:onbellek-yolu (/ d)
  (setq d (ea:onbellek-klasoru))
  (if d (strcat d "\\ebru_atolye.lsp")))

(defun ea:guncelle (yeni / kod yol f)
  (setq kod (ea:indir (strcat ea:site "autocad/ebru_atolye.lsp"))
        yol (ea:onbellek-yolu))
  (if (or (null kod) (null yol)
          (null (vl-string-search "(setq ea:surum" kod))
          (null (vl-string-search ";;; EA-SON" kod)))
    (princ "\nYeni s\U+00FCr\U+00FCm indirilemedi. Siteden elle indirebilirsin: EAYARDIM")
    (progn
      (vl-mkdir (ea:onbellek-klasoru))
      (setq f (open yol "w"))
      (if (null f)
        (princ "\nYeni s\U+00FCr\U+00FCm kaydedilemedi. Siteden elle indirebilirsin: EAYARDIM")
        (progn
          (princ kod f)
          (close f)
          (ea:ayar-yaz "onbellek-surum" yeni)
          (setq ea:ic-yukleme T)
          (load yol "")
          (setq ea:ic-yukleme nil)
          (princ (strcat "\nEbru At\U+00F6lye " ea:surum " kuruldu. Komutlar i\U+00E7in EA yaz.")))))))

;; sessiz: a\U+00E7\U+0131l\U+0131\U+015Fta g\U+00FCnde bir kez, yaln\U+0131zca haber verir
(defun ea:guncelleme-bak (sessiz / bugun metin yeni)
  (setq bugun (itoa (fix (getvar "CDATE"))))
  (if (or (not sessiz) (/= (ea:ayar "son-denetim" "") bugun))
    (progn
      (ea:ayar-yaz "son-denetim" bugun)
      (setq metin (ea:indir (strcat ea:site "autocad/surum.json"))
            yeni (if metin (ea:json-deger metin "version")))
      (cond
        ((null yeni)
         (if (not sessiz)
           (princ "\nG\U+00FCncelleme denetlenemedi (internet yok ya da bu AutoCAD s\U+00FCr\U+00FCm\U+00FC desteklemiyor). Yeni s\U+00FCr\U+00FCm\U+00FC siteden indirebilirsin: EAYARDIM")))
        ((> (ea:surum-sayi yeni) (ea:surum-sayi ea:surum))
         (if sessiz
           (princ (strcat "\nEbru At\U+00F6lye: yeni s\U+00FCr\U+00FCm " yeni " haz\U+0131r. Kurmak i\U+00E7in EAGUNCELLE yaz."))
           (ea:guncelle yeni)))
        (T
         (if (not sessiz) (princ (strcat "\nEbru At\U+00F6lye g\U+00FCncel (s\U+00FCr\U+00FCm " ea:surum ")."))))))))

(defun c:EAGUNCELLE ()
  (princ "\nEbru At\U+00F6lye \U+00B7 G\U+00FCncellemeleri denetle")
  (ea:guncelleme-bak nil)
  (princ))

;;; ============================================================ men\U+00FC ve yard\U+0131m
(defun c:EAYARDIM ()
  (ea:tarayici (strcat ea:site "#/kilavuz/autocad"))
  (princ "\nK\U+0131lavuz taray\U+0131c\U+0131da a\U+00E7\U+0131l\U+0131yor.")
  (princ))

(defun c:EA (/ v)
  (princ (strcat "\nEbru At\U+00F6lye " ea:surum " \U+00B7 \U+00E7izim birimi: " (ea:birim)))
  (initget "Temizle Katman Duvar kApi Pencere aLan paFta PDF laZer Birim Yardim Guncelle")
  (setq v (getkword "\nHangisi? [Temizle/Katman/Duvar/kApi/Pencere/aLan/paFta/PDF/laZer/Birim/Yardim/Guncelle]: "))
  (cond
    ((= v "Temizle") (c:EATEMIZLE))
    ((= v "Katman") (c:EAKATMAN))
    ((= v "Duvar") (c:EADUVAR))
    ((= v "kApi") (c:EAKAPI))
    ((= v "Pencere") (c:EAPENCERE))
    ((= v "aLan") (c:EAALAN))
    ((= v "paFta") (c:EAPAFTA))
    ((= v "PDF") (c:EAPDF))
    ((= v "laZer") (c:EALAZER))
    ((= v "Birim") (c:EABIRIM))
    ((= v "Yardim") (c:EAYARDIM))
    ((= v "Guncelle") (c:EAGUNCELLE)))
  (princ))

;;; ============================================================ y\U+00FCkleme
;; Daha yeni bir s\U+00FCr\U+00FCm indirilmi\U+015Fse (EAGUNCELLE) onu y\U+00FCkle
(if (and (null ea:ic-yukleme)
         (ea:onbellek-yolu)
         (findfile (ea:onbellek-yolu))
         (> (ea:surum-sayi (ea:ayar "onbellek-surum" "0")) (ea:surum-sayi ea:surum)))
  (progn
    (setq ea:ic-yukleme T)
    (load (ea:onbellek-yolu) "")
    (setq ea:ic-yukleme nil)))

(if (null ea:ic-yukleme)
  (progn
    (princ (strcat "\nEbru At\U+00F6lye " ea:surum " y\U+00FCklendi. Komutlar\U+0131 g\U+00F6rmek i\U+00E7in EA yaz\U+0131p Enter'a bas."))
    (ea:guncelleme-bak T)))
(princ)
;;; EA-SON
