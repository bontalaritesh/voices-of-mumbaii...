import unittest
from app.services.intents import recognize

class IntentTests(unittest.TestCase):
    def test_variants(self):
        cases=[
          ("Let's go home","go_to","home"),("Take me home please","go_to","home"),
          ("Walk towards the shop","go_to","tea_stall"),("Head to school","go_to","school"),
          ("Follow that road","follow_road",None),("Please stop here","stop",None),
          ("Talk to that man","talk",None),("Ask him for directions","talk",None),
          ("Where is the station?","directions","station"),
          ("Ask for directions to the beach","directions","beach"),
          ("What is this?","identify",None),("Can you help me?","help",None),
          ("I don't understand","help",None),("Bruno, come here","dog_follow",None),
          ("Wait for me","dog_wait",None),("Let's go","dog_follow",None),
          ("Bruno, find the ball","dog_find","ball"),("Let's take an auto","ride",None),
          ("Take an auto to the station","ride","station"),("Take me to the station","go_to","station"),
          ("Let's go to the beach","go_to","beach"),("Walk north","move","north"),
          ("घर चलो","go_to","home"),("स्कूल जाओ","go_to","school"),
          ("रुको","stop",None),("मुझे समझ नहीं आता","help",None),
          ("பள்ளிக்கு போ","go_to","school"),("இங்கே நிறுத்து","stop",None),
          ("शाळेत चल","go_to","school"),("रस्त्याने चल","follow_road",None),
          ("ghar chalo","go_to","home"),("pallikku po","go_to","school"),
          ("ruk jao","stop",None),("puriyala","help",None),
          ("Don't go home","clarify",None),("Get out of the auto","exit_vehicle",None)
        ]
        for text,action,target in cases:
            with self.subTest(text=text):
                result=recognize(text)
                self.assertIsNotNone(result)
                self.assertEqual((result.action,result.target),(action,target))

    def test_open_conversation_is_not_mistaken_for_command(self):
        self.assertIsNone(recognize("What do people like about living in Mumbai?"))
        self.assertIsNone(recognize("I had a lovely day yesterday"))

if __name__=="__main__":
    unittest.main()
